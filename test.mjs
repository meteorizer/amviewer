import {chromium} from 'playwright'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'msedge'})
try{
 const p=await browser.newPage()
 p.on('pageerror',console.error)
 p.on('console',m=>console.log(m.text().slice(0,200)))
 let external=false
 const mathRequests=[]
 p.on('request',r=>{if(/katex|woff2/i.test(r.url()))mathRequests.push(r.url())})
 await p.route('**/*',route=>{
  const u=new URL(route.request().url())
  if(u.hostname!=='localhost'){external=true;return route.abort()}
  if(u.pathname.endsWith('/night.png'))return route.fulfill({path:'showcase/night.png'})
  return route.fulfill({path:u.pathname.startsWith('/media/')?'sample.svg':'dist'+(u.pathname==='/'?'/index.html':u.pathname)})
 })
 await p.addInitScript(sample=>{
  window.runtime={WindowSetTitle(){}}
  let id=0
  window.go={main:{Viewer:{
   Open:async()=>({ID:++id,Name:'test.md',Size:1234}),
   More:async()=>({Done:true,Sizes:Array(500).fill(1234),Lines:Array(id===1?1:500).fill(800)}),
   Page:async(_,i)=>id===1?sample:'# Page '+i
  }}}
 },readFileSync('sample.md','utf8')+'\n\n<img src="https://example.org/track" onerror="alert(1)">')
 await p.goto('http://localhost/')
 await p.waitForTimeout(1700)
 console.log(await p.locator('main').innerText(),await p.locator('img').evaluateAll(a=>a.map(i=>[i.alt,i.naturalWidth])))
 assert.equal(await p.locator('figure img').count(),2)
 assert.equal(await p.locator('.hljs-keyword').count(),1)
 assert.equal(await p.locator('input:disabled').count(),2)
 assert.equal(await p.locator('table').count(),1)
 assert.equal(external,false)
 assert.equal(mathRequests.length,0)
 const showcase=readFileSync('showcase/Showcase.md','utf8')
 await p.evaluate(async source=>{
  const viewer=window.go.main.Viewer
  const original=viewer.Page
  viewer.Page=async(id,i)=>id===2?source:original(id,i)
  viewer.More=async id=>({Done:true,Sizes:Array(500).fill(1234),Lines:Array(id===2?1:500).fill(800)})
 },showcase+'\n\nInline: '+String.fromCharCode(96)+'$notMath$'+String.fromCharCode(96)+' and $5 or $10.\n\n$$x^2$$\n\n$\\badCommand$')
 await p.keyboard.press('F5')
 await p.waitForSelector('.katex-display',{timeout:5000})
 await p.locator('#관측-기록').scrollIntoViewIfNeeded()
 await p.waitForFunction(()=>document.querySelectorAll('.katex').length===6,null,{timeout:5000})
 assert.equal(await p.locator('.katex-display').count(),3)
 await p.evaluate(()=>document.fonts.ready)
 assert.ok(mathRequests.some(r=>r.endsWith('.woff2')))
 assert.ok(await p.evaluate(()=>document.fonts.check('16px KaTeX_Main')))
 await p.locator('main').evaluate(m=>m.scrollTop=m.scrollHeight)
 await p.waitForSelector('.math-error',{timeout:5000})
 assert.equal(await p.locator('.katex').count(),7)
 assert.equal(await p.locator('code:text("$notMath$")').count(),1)
 assert.equal(external,false)
 const preview=p.locator('body>#link-preview')
 const link=p.getByRole('link',{name:'국제유성기구'})
 await link.hover()
 assert.equal(await preview.isVisible(),true)
 assert.equal(await preview.textContent(),'https://www.imo.net/')
 const box=await preview.boundingBox()
 assert.ok(box.x<10 && box.y+box.height<=p.viewportSize().height-25)
 await p.mouse.move(3,3)
 assert.equal(await preview.isVisible(),false)
 await link.evaluate(a=>a.href='https://example.org/'+ 'x'.repeat(500))
 await link.hover()
 assert.ok(await preview.evaluate(el=>el.scrollWidth>el.clientWidth && el.offsetHeight<30))
 await p.getByRole('link',{name:'첫 화면으로'}).hover()
 assert.equal(await preview.isVisible(),false)
 console.log('External URL preview OK')
 console.log('KaTeX, bundled fonts, literal dollars and invalid input OK')
 await p.keyboard.press('F5')
 await p.waitForSelector('h1:text("Page 0")')
 await p.locator('main').evaluate(m=>m.scrollTop=m.scrollHeight)
 await p.waitForSelector('h1:text("Page 499")',{timeout:4000})
 assert.ok(await p.locator('h1').count()<10)
 console.log('OK')
}finally{await browser.close()}
