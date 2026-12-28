// Preserve TeX before Markdown consumes escapes, underscores and superscripts.
export function math(md){
 md.inline.ruler.before('escape','formula',(state,silent)=>{
  const {src,pos,posMax}=state
  if(src[pos]!=='$')return false
  const delimiter=src[pos+1]==='$'?'$$':'$'
  const start=pos+delimiter.length
  if(delimiter==='$' && /\s/.test(src[start]))return false
  for(let i=start;i<posMax;i++){
   if(src[i]==='\\'){i++;continue}
   if(src[i]!=='$'||!src.startsWith(delimiter,i))continue
   if(i===start||i+delimiter.length>posMax)return false
   if(delimiter==='$' && (/\s/.test(src[i-1])||/\d/.test(src[i+1])))return false
   if(!silent)state.push(delimiter==='$'?'formula':'display_formula','span',0).content=src.slice(start,i)
   state.pos=i+delimiter.length
   return true
  }
  return false
 })
 md.block.ruler.before('fence','display_formula',(state,start,end,silent)=>{
  const line=n=>state.src.slice(state.bMarks[n]+state.tShift[n],state.eMarks[n]).trimEnd()
  if(!line(start).startsWith('$$'))return false
  let last=start
  const first=line(start).slice(2)
  if(!first.endsWith('$$')){
   do{last++}while(last<end&&!line(last).endsWith('$$')&&last-start<500)
   if(last>=end||!line(last).endsWith('$$'))return false
  }
  if(silent)return true
  const token=state.push('display_formula','span',0)
  token.content=state.getLines(start,last+1,state.blkIndent,false).trim().slice(2,-2).trim()
  token.map=[start,last+1]
  state.line=last+1
  return true
 },{alt:['paragraph','reference','blockquote','list']})
 for(const type of ['formula','display_formula']){
  md.renderer.rules[type]=(tokens,i)=>'<span class="'+type+'">'+md.utils.escapeHtml(tokens[i].content)+'</span>'
 }
}

let stylesheet
export async function typeset(node,library){
 const text=node.textContent.trim()
 if(!text||text.length>32000)return
 stylesheet??=new Promise((resolve,reject)=>{
  const link=document.createElement('link')
  link.rel='stylesheet'
  link.href='/katex.css'
  link.onload=resolve
  link.onerror=reject
  document.head.append(link)
 })
 try{
  await Promise.all([stylesheet,library('katex')])
  if(!node.isConnected)return
  const output=document.createElement('span')
  const displayMode=!node.classList.contains('formula')
  if(displayMode)output.className='math-scroll'
  window.katex.render(text,output,{displayMode,trust:false,throwOnError:true,maxSize:30,maxExpand:1000})
  const target=node.matches('pre>code')?node.parentElement:node
  target.replaceWith(output)
 }catch(error){
  node.title=String(error)
  node.classList.add('math-error')
 }
}
