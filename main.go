package main

import (
	"bufio"
	"bytes"
	"context"
	"embed"
	"errors"
	"io"
	"io/fs"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"unicode/utf8"

	"github.com/wailsapp/wails/v2"
	"github.com/wailsapp/wails/v2/pkg/options"
	"github.com/wailsapp/wails/v2/pkg/options/assetserver"
	"github.com/wailsapp/wails/v2/pkg/options/windows"
	"github.com/wailsapp/wails/v2/pkg/runtime"
)

//go:embed all:dist
var assets embed.FS

type Viewer struct {
	ctx     context.Context
	mu      sync.Mutex
	path    string
	file    *os.File
	id      int
	size    int64
	reader  *bufio.Reader
	offsets []int64
}
type Info struct {
	ID   int
	Name string
	Size int64
}
type Batch struct {
	Lines []int
	Sizes []int
	Done  bool
}

func (v *Viewer) Open(dialog bool) (Info, error) {
	path := v.pathName()
	if dialog || path == "" {
		p, err := runtime.OpenFileDialog(v.ctx, runtime.OpenDialogOptions{Title: "Markdown 열기", Filters: []runtime.FileFilter{{DisplayName: "Markdown", Pattern: "*.md;*.markdown;*.mdown;*.mkd;*.mdx;*.qmd;*.rmd;*.mdwn;*.mdtxt;*.txt"}}})
		if p == "" || err != nil {
			return Info{}, err
		}
		path = p
	}
	return v.load(path)
}
func (v *Viewer) pathName() string { v.mu.Lock(); defer v.mu.Unlock(); return v.path }
func (v *Viewer) load(path string) (Info, error) {
	f, err := os.Open(path)
	if err != nil {
		return Info{}, err
	}
	s, err := f.Stat()
	if err != nil || !s.Mode().IsRegular() {
		f.Close()
		return Info{}, errors.New("일반 파일만 열 수 있습니다")
	}
	v.mu.Lock()
	defer v.mu.Unlock()
	if v.file != nil {
		v.file.Close()
	}
	v.file = f
	v.path = path
	v.size = s.Size()
	v.id++
	v.offsets = []int64{0}
	v.reader = bufio.NewReaderSize(f, 256<<10)
	return Info{v.id, s.Name(), v.size}, nil
}

// Prefer paragraph breaks. Bound even an unterminated fence or a single huge line.
func boundary(b []byte, last bool) (int, int) {
	var fence byte
	width, lines := 0, 0
	for i := 0; i < len(b); {
		n := bytes.IndexByte(b[i:], '\n')
		if n < 0 {
			break
		}
		line := bytes.TrimSpace(b[i : i+n])
		i += n + 1
		lines++
		if len(line) >= 3 && (line[0] == '`' || line[0] == '~') {
			j := 1
			for j < len(line) && line[j] == line[0] {
				j++
			}
			if fence == 0 && j >= 3 {
				fence = line[0]
				width = j
			} else if fence == line[0] && j >= width && j == len(line) {
				fence = 0
			}
		}
		if (fence == 0 && len(line) == 0 && (i >= 48<<10 || lines >= 800)) || lines >= 4000 || i >= 192<<10 {
			return i, lines
		}
	}
	n := len(b)
	if !last {
		n--
		for n > 0 && !utf8.RuneStart(b[n]) && len(b)-n < 5 {
			n--
		}
	}
	if last && b[n-1] != 10 {
		lines++
	}
	return n, lines
}
func (v *Viewer) More(id int) (Batch, error) {
	v.mu.Lock()
	defer v.mu.Unlock()
	if id != v.id || v.file == nil {
		return Batch{}, errors.New("문서 변경됨")
	}
	var batch Batch
	start := v.offsets[len(v.offsets)-1]

	for start < v.size {
		buf, e := v.reader.Peek(int(min(256<<10, v.size-start)))
		n := len(buf)
		if e != nil && e != io.EOF {
			return Batch{}, e
		}
		if n < int(min(256<<10, v.size-start)) {
			return Batch{}, errors.New("파일이 변경되었습니다. F5로 다시 열어 주세요.")
		}
		count, lines := boundary(buf[:n], start+int64(n) >= v.size)
		v.reader.Discard(count)
		start += int64(count)
		v.offsets = append(v.offsets, start)
		batch.Lines = append(batch.Lines, lines)
		batch.Sizes = append(batch.Sizes, count)
		if len(v.offsets) == 2 || len(batch.Lines) >= 64 {
			break
		}
	}
	batch.Done = start >= v.size
	return batch, nil
}
func (v *Viewer) Page(id, i int) (string, error) {
	v.mu.Lock()
	defer v.mu.Unlock()
	if id != v.id || i < 0 || i >= len(v.offsets)-1 {
		return "", errors.New("잘못된 범위")
	}
	b := make([]byte, v.offsets[i+1]-v.offsets[i])
	_, err := v.file.ReadAt(b, v.offsets[i])
	return string(b), err
}

var images = map[string]string{".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif", ".svg": "image/svg+xml", ".bmp": "image/bmp", ".avif": "image/avif", ".ico": "image/x-icon"}

func (v *Viewer) image(w http.ResponseWriter, r *http.Request) {
	v.mu.Lock()
	base := filepath.Dir(v.path)
	prefix := "/media/" + strconv.Itoa(v.id) + "/"
	v.mu.Unlock()
	name, ok := strings.CutPrefix(r.URL.Path, prefix)
	mime := images[strings.ToLower(filepath.Ext(name))]
	if !ok || mime == "" || !filepath.IsLocal(name) {
		http.NotFound(w, r)
		return
	}
	root, e := os.OpenRoot(base)
	if e != nil {
		http.NotFound(w, r)
		return
	}
	defer root.Close()
	f, e := root.Open(name)
	if e != nil {
		http.NotFound(w, r)
		return
	}
	defer f.Close()
	w.Header().Set("Content-Type", mime)
	w.Header().Set("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; img-src data:")
	w.Header().Set("Cache-Control", "no-store")
	io.Copy(w, f)
}
func main() {
	v := &Viewer{}
	title := "AMViewer"
	if len(os.Args) > 1 {
		v.path, _ = filepath.Abs(os.Args[1])
		title = filepath.Base(v.path) + " — AMViewer"
	}
	web, _ := fs.Sub(assets, "dist")
	err := wails.Run(&options.App{Title: title, Width: 990, Height: 820, MinWidth: 400, MinHeight: 320,
		AssetServer: &assetserver.Options{Assets: web, Handler: http.HandlerFunc(v.image)},
		OnStartup:   func(ctx context.Context) { v.ctx = ctx },
		Windows:     &windows.Options{IsZoomControlEnabled: true}, Bind: []interface{}{v}})
	if err != nil {
		panic(err)
	}
}
