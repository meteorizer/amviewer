import {math,typeset} from './math.js'
import MarkdownIt from 'markdown-it'
import footnote from 'markdown-it-footnote'
import tasks from 'markdown-it-task-lists'
import mark from 'markdown-it-mark'
import sub from 'markdown-it-sub'
import sup from 'markdown-it-sup'
import clean from 'dompurify'

const md=new MarkdownIt({html:true,linkify:true})
md.use(math)
for(const plugin of [footnote,tasks,mark,sub,sup])md.use(plugin)
const $=s=>document.querySelector(s), main=$('main')
let doc,sections,blocks,total,allowed,serial=0
const modules={}
function library(name){
 return modules[name]??=new Promise((resolve,reject)=>{
  const script=document.createElement('script')
  script.src='/'+name+'.js'
  script.onload=()=>{
   if(name==='mermaid')window.mermaid.initialize({startOnLoad:false,securityLevel:'strict',
    theme:matchMedia('(prefers-color-scheme:dark)').matches?'dark':'default',suppressErrorRendering:true})
   resolve()
  }
  script.onerror=reject
  document.head.append(script)
 })
}
const svgURL=text=>'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(text)
const observed='pre>code[class],span.formula,span.display_formula'
async function decorate(code){
 if(code.matches('span.formula,span.display_formula,pre>code.language-math'))return typeset(code,library)
 const lang=Array.from(code.classList).find(c=>c.startsWith('language-'))?.slice(9).toLowerCase()
 const text=code.textContent
 if(!lang||text.length>150000)return
 try{
  if(lang==='mermaid'||lang==='svg'){
   let src=text
   if(lang==='mermaid'){
    await library('mermaid')
    if(!code.isConnected)return
    src=(await window.mermaid.render('diagram'+(++serial),text)).svg
   }
   const figure=document.createElement('figure'),img=new Image()
   img.alt=lang
   img.onload=()=>{figure.append(img);code.parentElement?.replaceWith(figure)}
   img.src=svgURL(src)
  }else{
   await library('highlight')
   if(code.isConnected&&window.hljs.getLanguage(lang))code.innerHTML=window.hljs.highlight(text,{language:lang,ignoreIllegals:true}).value
  }
 }catch{code.title='원문 표시'}
}
function image(img,src){
 if(!src)return
 img.loading='lazy'
 img.referrerPolicy='no-referrer'
 if(/^https:\/\//i.test(src)){
  if(!allowed){img.dataset.remote=src;$('#remote').hidden=false;return}
  img.src=src
 }else if(/^data:image\//i.test(src))img.src=src
 else if(!/^(?:[a-z]+:|[\\/])/i.test(src)){
  const prefix='/media/'+doc.ID+'/'
  const url=new URL(src,location.origin+prefix)
  if(url.pathname.startsWith(prefix))img.src=url.href
 }
}
// Strip network-bearing attributes before the sanitized fragment enters the document.
clean.addHook('uponSanitizeAttribute',(node,a)=>{
 if(a.attrName==='src'&&node.nodeName==='IMG')node.localSource=a.attrValue
 if(['src','srcset','poster','background','style','xlink:href'].includes(a.attrName))a.keepAttr=false
 if(a.attrName==='href'&&node.nodeName!=='A')a.keepAttr=false
})
function render(section,text){
 const fragment=clean.sanitize(md.render(text),{RETURN_DOM_FRAGMENT:true,FORBID_TAGS:['style','form','video','audio','button','iframe','object','embed','math','foreignObject','use','image','animate','set'],ALLOW_DATA_ATTR:false})
 for(const img of fragment.querySelectorAll('img')){try{image(img,img.localSource)}catch{img.removeAttribute('src')}}
 for(const el of fragment.querySelectorAll('input'))el.disabled=true
 for(const h of fragment.querySelectorAll('h1,h2,h3,h4,h5,h6'))h.id=h.textContent.trim().toLowerCase().replace(/[^\p{L}\p{N}_ -]/gu,'').replace(/ /g,'-')
 section.replaceChildren(fragment)
 section.style.height='auto'
 for(const code of section.querySelectorAll(observed))blocks.observe(code)
}
function progress(){
 const max=main.scrollHeight-main.clientHeight
 $('#progress').textContent=doc?(max>0?Math.round(100*main.scrollTop/max):100)+'%':''
}
main.onscroll=()=>{hidePreview();progress()}
function empty(message){
 main.replaceChildren()
 const box=document.createElement('div'),btn=document.createElement('button')
 box.className='empty';btn.textContent='Markdown 열기  ·  Ctrl+O';btn.onclick=()=>open(true)
 box.append(message,btn);main.append(box)
}
const api=()=>window.go.main.Viewer
async function open(dialog){
 try{
  const current=await api().Open(dialog)
  if(!current.ID){if(!doc)empty('AMViewer');return}
  hidePreview()
  doc=current;allowed=false;total=0
  sections?.disconnect();blocks?.disconnect()
  main.replaceChildren();main.scrollTop=0
  window.runtime.WindowSetTitle(doc.Name+' — AMViewer')
  $('#file').textContent=doc.Name
  $('#remote').hidden=true
  $('#size').title=doc.Size.toLocaleString()+' bytes'
  $('#size').textContent=doc.Size<1024?doc.Size+' B':doc.Size<1048576?(doc.Size/1024).toFixed(1)+' KiB':(doc.Size/1048576).toFixed(2)+' MiB'
  blocks=new IntersectionObserver(entries=>{
   for(const e of entries)if(e.isIntersecting){blocks.unobserve(e.target);decorate(e.target)}
  },{root:main,rootMargin:'350px'})
  sections=new IntersectionObserver(entries=>{
   for(const {target:s,isIntersecting} of entries){
    if(current!==doc)break
    if(isIntersecting){
     if(s.childNodes.length)continue
     const request=s.request={}
     api().Page(current.ID,s.index).then(text=>{
      if(current===doc&&request===s.request){render(s,text);progress()}
     }).catch(err=>{if(current===doc)s.textContent=String(err)})
    }else{
     s.request=null
     if(s.childNodes.length){
      s.style.height=Math.min(s.limit,s.getBoundingClientRect().height)+'px'
      for(const c of s.querySelectorAll(observed))blocks.unobserve(c)
      s.replaceChildren()
     }
    }
   }
  },{root:main,rootMargin:'1000px'})
  if(!doc.Size)empty('빈 파일')
  while(current===doc){
   const batch=await api().More(current.ID)
   if(current!==doc)return
   for(const [i,lines] of (batch.Lines||[]).entries()){
    total+=lines
    const s=document.createElement('section')
    // Keep distant placeholders within the WebView scroll range even for huge files.
    s.limit=Math.max(16,Math.floor(20000000*batch.Sizes[i]/doc.Size))
    s.style.height=Math.min(s.limit,75000,Math.max(100,lines*21))+'px'
    s.index=main.childElementCount;main.append(s);sections.observe(s)
   }
   $('#lines').textContent=total.toLocaleString()+'행'+(batch.Done?'':'…')
   progress()
   if(batch.Done)break
   await new Promise(r=>setTimeout(r,0))
  }
 }catch(e){if(doc)$('#file').textContent=String(e);else empty(String(e))}
}
$('#remote').onclick=()=>{
 allowed=true;$('#remote').hidden=true
 for(const img of main.querySelectorAll('img[data-remote]'))image(img,img.dataset.remote)
}
const preview=$('body>#link-preview')
function externalURL(anchor){
 const href=anchor?.getAttribute('href')||''
 if(!/^https?:\/\//i.test(href))return ''
 try{return new URL(href).href}catch{return ''}
}
function hidePreview(){
 preview.hidden=true
 preview.textContent=''
}
function showPreview(e){
 const url=externalURL(e.target.closest('a'))
 if(!url)return hidePreview()
 preview.textContent=url
 preview.hidden=false
}
main.addEventListener('mouseover',showPreview)
main.addEventListener('mouseout',hidePreview)
main.addEventListener('focusin',showPreview)
main.addEventListener('focusout',hidePreview)
window.addEventListener('blur',hidePreview)
main.onclick=e=>{
 hidePreview()
 const a=e.target.closest('a')
 if(!a)return
 e.preventDefault()
 const href=a.getAttribute('href')||''
 if(href.startsWith('#')){
  try{document.getElementById(decodeURIComponent(href.slice(1)))?.scrollIntoView()}catch{}
 }else{
  const url=externalURL(a)
  if(url)window.runtime.BrowserOpenURL(url)
 }
}
main.onauxclick=e=>e.preventDefault()
main.ondragstart=e=>e.preventDefault()
$('#open').onclick=()=>open(true)
window.onkeydown=e=>{
 if(e.ctrlKey&&e.key.toLowerCase()==='o'){e.preventDefault();open(true)}
 if(e.key==='F5'){e.preventDefault();open(false)}
}
window.addEventListener('load',()=>open(false))
