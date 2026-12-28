import {build} from 'esbuild'
import {copyFileSync} from 'node:fs'
await build({entryPoints:['app.js','highlight.js'],bundle:true,minify:true,outdir:'dist',target:'es2021'})
for(const f of ['style.css','index.html'])copyFileSync(f,'dist/'+f)
copyFileSync('node_modules/mermaid/dist/mermaid.min.js','dist/mermaid.js')

import {mkdirSync,readdirSync} from 'node:fs'
const math='node_modules/katex/dist/'
copyFileSync(math+'katex.min.js','dist/katex.js')
copyFileSync(math+'katex.min.css','dist/katex.css')
mkdirSync('dist/fonts',{recursive:true})
for(const f of readdirSync(math+'fonts')){
 if(f.endsWith('.woff2'))copyFileSync(math+'fonts/'+f,'dist/fonts/'+f)
}
