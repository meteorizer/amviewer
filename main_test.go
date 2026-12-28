package main

import (
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
	"unicode/utf8"
)

func TestLarge(t *testing.T) {
	path := filepath.Join(t.TempDir(), "큰 파일.md")
	f, e := os.Create(path)
	if e != nil {
		t.Fatal(e)
	}
	part := strings.Repeat("# 문서\n\n"+strings.Repeat("본문입니다. ", 18)+"\n\n", 4096)
	for i := 0; i < 110; i++ {
		if _, e = f.WriteString(part); e != nil {
			t.Fatal(e)
		}
	}
	f.Close()
	start := time.Now()
	v := &Viewer{}
	info, e := v.load(path)
	if e != nil {
		t.Fatal(e)
	}
	defer v.file.Close()
	lines := 0
	for {
		batch, e := v.More(info.ID)
		if e != nil {
			t.Fatal(e)
		}
		if lines == 0 {
			first, e := v.Page(info.ID, 0)
			if e != nil || !strings.HasPrefix(first, "# 문서") {
				t.Fatal(e)
			}
			t.Log("first page read", time.Since(start))
		}
		for _, n := range batch.Lines {
			lines += n
		}
		if batch.Done {
			break
		}
	}
	t.Log(info.Size, "bytes indexed in", time.Since(start), len(v.offsets)-1, "sections")
	if lines != 4096*4*110 || v.offsets[len(v.offsets)-1] != info.Size {
		t.Fatal(lines)
	}
}
func TestBoundary(t *testing.T) {
	s := "```js\n" + strings.Repeat("hello\n\n", 500) + "```\n\n"
	n, _ := boundary([]byte(s+"after"), true)
	if n != len(s) {
		t.Fatal(n)
	}
	b := []byte(strings.Repeat("가", 90000))
	n, _ = boundary(b[:256<<10], false)
	if !utf8.Valid(b[:n]) {
		t.Fatal(n)
	}
}
func TestMedia(t *testing.T) {
	dir := t.TempDir()
	os.WriteFile(filepath.Join(dir, "ok.svg"), []byte("svg"), 0600)
	v := Viewer{path: filepath.Join(dir, "sample.md"), id: 1}
	for path, status := range map[string]int{"/media/1/ok.svg": 200, "/media/1/../ok.svg": 404, "/media/2/ok.svg": 404, "/media/1/file.html": 404} {
		w := httptest.NewRecorder()
		v.image(w, httptest.NewRequest("GET", path, nil))
		if w.Code != status {
			t.Fatal(path, w.Code)
		}
	}
}
