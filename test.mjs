import {chromium} from 'playwright-core'
import {createServer} from 'node:http'
import {readFileSync,existsSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {plannerSync} from './sync.mjs'
const testEnv={...process.env,FIREBASE_PROJECT_ID:'demo-ever',FIREBASE_API_KEY:'not-a-real-api-key',FIREBASE_APP_ID:'test',FIREBASE_AUTH_DOMAIN:'demo-ever.firebaseapp.com',PLANNER_TEST:'1'}
execFileSync(process.execPath,['build.mjs','online'],{env:testEnv})
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge',headless:true})
const types={html:'text/html; charset=utf-8',js:'text/javascript',png:'image/png',woff2:'font/woff2',webmanifest:'application/manifest+json'}
async function checkDesign(page){
 await page.waitForSelector('.hero')
 const result=await page.evaluate(async()=>{
  const photo=document.querySelector('.hero>img')
  await photo.decode()
  await document.fonts.load('30px script')
  return [photo.naturalWidth>1000,document.fonts.check('30px script'),document.querySelectorAll('.quick svg').length,document.querySelectorAll('aside button svg').length>10]
 })
 assert.deepEqual(result,[true,true,6,true])
}
for(const name of ['buyer','demo']){
 const page=await browser.newPage()
 await page.goto(new URL('./dist/'+name+'/index.html',import.meta.url).href)
 await checkDesign(page)
 await page.close()
 console.log('PASS local file',name,'portrait, lettering and icons')
}
async function test(edition,width){
 const online=edition==='online'
 const dir=online?'.test-online/':'dist/'+edition+'/'
 const config=JSON.parse(readFileSync(dir+'vercel.json'))
 const server=createServer((req,res)=>{
  const name=req.url==='/'?'index.html':req.url.slice(1)
  if(!/^[\w.-]+$/.test(name)||!existsSync(dir+name)){res.writeHead(404);res.end();return}
  for(const h of config.headers[0].headers)res.setHeader(h.key,h.value)
  res.setHeader('Content-Type',types[name.split('.').pop()]||'text/plain')
  res.end(readFileSync(dir+name))
 })
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
 const origin='http://127.0.0.1:'+server.address().port
 const context=await browser.newContext({viewport:{width,height:850}})
 const page=await context.newPage()
 page.setDefaultTimeout(10000)
 const errors=[],requests=[],docs=new Map()
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,200))})
 const token=['{"alg":"none"}',JSON.stringify({sub:'testuser',user_id:'testuser',iat:Math.floor(Date.now()/1000),exp:Math.floor(Date.now()/1000)+3600,auth_time:Math.floor(Date.now()/1000)})].map(x=>Buffer.from(x).toString('base64url')).join('.')+'.'
 await page.exposeFunction('mockCloud',async req=>{
  const u=new URL(req.url)
  requests.push(u.hostname)
  if(!online)throw Error('Unexpected network call')
  let json={}
  const user={email:'person@example.com',localId:'testuser',emailVerified:true,providerUserInfo:[]}
  if(u.hostname==='identitytoolkit.googleapis.com'){
   json=u.pathname.endsWith('lookup')?{users:[user]}:{...user,idToken:token,refreshToken:'test',expiresIn:'3600'}
  }else if(u.hostname==='firestore.googleapis.com'){
   const body=JSON.parse(req.body),time=new Date().toISOString()
   assert.equal(req.authorization,'Bearer '+token)
   if(u.pathname.endsWith(':batchGet')){
    json=body.documents.map(name=>docs.has(name)?{found:docs.get(name),readTime:time}:{missing:name,readTime:time})
   }else if(u.pathname.endsWith(':commit')){
    for(const w of body.writes){
     if(w.update)docs.set(w.update.name,{...w.update,updateTime:time,createTime:time})
     if(w.delete)docs.delete(w.delete)
    }
    json={commitTime:time,writeResults:body.writes.map(()=>({updateTime:time}))}
   }else throw Error('Unexpected network call')
  }else throw Error('Unexpected network call')
  return json
 })
 await page.addInitScript(()=>{
  const nativeFetch=window.fetch.bind(window)
  window.fetch=async(input,init)=>{
   const request=new Request(input instanceof Request?input:new URL(input,location.href),init)
   if(new URL(request.url).origin===location.origin)return nativeFetch(input,init)
   if(!navigator.onLine)throw Error('offline')
   const data=await window.mockCloud({url:request.url,authorization:request.headers.get('authorization'),body:await request.text()})
   return Response.json(data)
  }
 })
 try{
  await page.goto(origin)
  await page.evaluate(async()=>{await navigator.serviceWorker.ready})
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller)
  const manifest=await page.evaluate(async()=>await (await fetch('/manifest.webmanifest')).json())
  assert.equal(manifest.display,'standalone')
  for(const icon of manifest.icons)assert.equal(readFileSync(dir+icon.src).readUInt32BE(16),parseInt(icon.sizes))
  if(online){
   await page.fill('#login input[type=email]','person@example.com')
   await page.fill('#login input[type=password]','example-password')
   await page.click('#login button:first-child')
  }
  await page.waitForSelector('.hero')
  await checkDesign(page)
  await page.evaluate(()=>go('Settings'))
  await page.getByText('Install planner',{exact:true}).click()
  await page.waitForSelector('dialog[open]')
  await page.keyboard.press('Escape')
  if(online)await page.waitForFunction(()=>document.querySelector('[data-sync]')?.textContent==='Synced')
  if(edition==='demo'){
   page.once('dialog',dialog=>dialog.accept())
   await page.evaluate(()=>go('Documents'))
   assert.equal(await page.evaluate(()=>page),'Settings')
  }else{
   await page.evaluate(()=>go('Documents'))
   assert.equal(await page.evaluate(()=>page),'Documents')
  }
  await context.setOffline(true)
  await page.reload()
  await page.waitForSelector('.hero')
  await page.evaluate(()=>edit('Checklist'))
  await page.fill('dialog [name=Task]','Offline test')
  await page.click('dialog .primary')
  await page.reload()
  await page.waitForSelector('.hero')
  assert(await page.evaluate(()=>d.Checklist.some(x=>x.Task==='Offline test')))
  await context.setOffline(false)
  if(online){
   await page.evaluate(()=>cloud.retry())
   await checkDesign(page)
  await page.evaluate(()=>go('Settings'))
   await page.waitForFunction(()=>document.querySelector('[data-sync]')?.textContent==='Synced')
   assert.equal(docs.size,2)
   const chunk=[...docs.values()].find(x=>x.fields.data)
   assert(Buffer.from(chunk.fields.data.bytesValue,'base64').toString().includes('Offline test'))
   await page.click('button:has-text("Sign out")')
   await page.waitForSelector('#login')
   assert.equal(await page.evaluate(()=>localStorage.getItem('ever-cloud:demo-ever:testuser')),null)
   await page.fill('#login input[type=email]','person@example.com')
   await page.fill('#login input[type=password]','example-password')
   await page.click('#login button:first-child')
   await page.waitForSelector('.hero')
   assert(await page.evaluate(()=>d.Checklist.some(x=>x.Task==='Offline test')))
  }else assert.equal(requests.length,0)
  assert.deepEqual(errors,[])
  console.log('PASS',edition,width,'manifest, install help, offline reload, edits, storage and edition access')
 }catch(e){console.error(errors,await page.locator('body').innerText().catch(()=>''));throw e}
 finally{await context.close();server.close()}
}
try{
 for(const [name,width] of [['demo',390],['buyer',1366],['online',768]])await test(name,width)
 let state={version:1,pending:true,data:'local'},choice='later',writes=0
 const engine=plannerSync({store:{get:()=>state,put:x=>state=x},read:async()=>({version:2,data:'remote'}),commit:async v=>{assert.equal(v,2);writes++},apply:()=>{},report:()=>{},canApply:()=>true,choose:()=>choice})
 await engine.start();assert.equal(writes,0);assert.equal(state.data,'local')
 choice='local';await engine.sync();assert.equal(writes,1);assert.equal(state.version,3)
 console.log('PASS conflict deferral and explicit overwrite')
}finally{await browser.close()}



