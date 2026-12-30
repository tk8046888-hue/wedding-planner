import {readFileSync,mkdirSync,writeFileSync,copyFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {build} from 'esbuild'
import {PNG} from 'pngjs'
const edition=process.argv[2],names={demo:'Free Demo',buyer:'Buyer',online:'Online'}
if(!Object.hasOwn(names,edition))throw Error('Choose demo, buyer or online')
const out=process.env.PLANNER_TEST==='1'?'.test-online/':'dist/'+edition+'/'
mkdirSync(out,{recursive:true})
const read=f=>readFileSync(f,'utf8').replaceAll('\r\n','\n').replace(/^\uFEFF/,'')
const write=(f,data)=>writeFileSync(out+f,data)
const json=v=>JSON.stringify(v,null,2)
const online=edition==='online'
const settings=['API_KEY','AUTH_DOMAIN','PROJECT_ID','APP_ID'].map(k=>process.env['FIREBASE_'+k]||'')
const [apiKey,authDomain,projectId,appId]=settings
if(online&&!settings.every(Boolean)){
 if(process.env.VERCEL||settings.some(Boolean)||process.env.REQUIRE_CLOUD)throw Error('Supply all four Firebase web settings per DEPLOY.md')
 console.warn('Online setup preview only. Authentication disabled until configured.')
}
const title='Ever After · '+names[edition]
const icons=[180,192,512].map(size=>{
 const icon=new PNG({width:size,height:size})
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  let gold=0
  for(const a of [.25,.75])for(const b of [.25,.75]){
   const u=(x+a)/size,v=(y+b)/size
   if([.39,.61].some(cx=>Math.abs(Math.hypot(u-cx,v-.55)-.185)<.017)||Math.abs(u-.39)+Math.abs(v-.274)<.076)gold++
  }
  const i=(size*y+x)*4
  icon.data.set([52+gold*47,72+gold*37,59+gold*27,255],i)
 }
 const src='icon-'+size+'.png'
 write(src,PNG.sync.write(icon))
 return {src,sizes:size+'x'+size,type:'image/png'}
})
write('manifest.webmanifest',json({id:'/',name:title,short_name:'Ever '+names[edition],start_url:'/',scope:'/',display:'standalone',background_color:'#f8f5ef',theme_color:'#34483b',icons:[...icons.slice(1),{...icons[2],purpose:'maskable'}]}))
let html=['page.txt','logic.txt','photo.js','personal.js','end.txt'].map(read).join('\n')
function replace(a,b){
 if(!html.includes(a))throw Error('Missing template hook '+a)
 html=html.replace(a,()=>b)
}
replace('</style>',read('custom.css')+read('responsive.css')+'</style>')
replace('<title>Ever After • Wedding Planner</title>',`<title>${title}</title>
<link rel="manifest" href="./manifest.webmanifest"><link rel="apple-touch-icon" href="icon-180.png">
<link rel="icon" href="icon-192.png"><meta name="theme-color" content="#34483b">
<meta name="apple-mobile-web-app-capable" content="yes">`)
replace('<script>ICONSJS</script><script>',`<script>${read("icons.js")}</script>${online?'<script src="cloud.js"></script>':''}<script>const edition='${edition}';\n`+read('pwa.js')+'\n')

replace('FONTDATA',readFileSync('script.woff2').toString('base64'))
replace('PHOTO',readFileSync('cover.png').toString('base64'))
replace('x.id??d[k].indexOf(x)','Number.isInteger(x.id)?x.id:d[k].indexOf(x)')
replace('function go(k){','function go(k){if(demoLocked(k))return;')
replace('function edit(k,i=-1){','function edit(k,i=-1){if(demoLocked(k))return;')
replace('function settings(){return', "function settings(){return '<section>'+editionSettings()+'</section><br>'+")
if(edition==='demo'){
 replace("const key='everafter-v1'","const key='everafter-demo-v1'")

 replace('Wedding planner</small>','Free demo</small>')
 replace("function csv(){","function csv(){if(demoLocked('Export'))return;")
 replace("function backup(){","function backup(){if(demoLocked('Export'))return;")
 replace("async function restore(f){","async function restore(f){if(demoLocked('Export'))return;")
 replace('This planner starts with sample entries.', 'Editing sample data in this tab.')
 html=html.replaceAll('localStorage','sessionStorage')
}
if(online){
 await build({entryPoints:['cloud.js'],outfile:out+'cloud.js',bundle:true,format:'iife',minify:true,legalComments:'inline',define:{FIREBASE_CONFIG:JSON.stringify({apiKey,authDomain,projectId,appId})}})
 replace('try{d=JSON.parse(localStorage.getItem(key))||d}catch{}','')
 replace('localStorage.setItem(key,next)','cloud.save(next)')
 replace('localStorage.setItem(key,JSON.stringify(d))','cloud.save(JSON.stringify(d))')
 replace('This planner starts with sample entries. Deleting all data removes your entries, photos and settings from this browser. Changes stay in this browser.', 'Changes sync with your account. Deleting planner data resets the synced plan on all devices once online.')
 replace('from this browser? Cancel','from this account across all devices? Cancel')
 replace('\nrender()\n</script>', '\n'+read('start-cloud.js')+'\n</script>')
}
write('index.html',html)
const assets=['LICENSE.txt','OFL.txt']
for(const f of assets)copyFileSync(f,out+f)
const files=['index.html','manifest.webmanifest',...icons.map(i=>i.src),...assets,...online?['cloud.js']:[]]
const hash=createHash('sha256').update(read('worker.js'))
for(const f of files)hash.update(readFileSync(out+f))
write('sw.js',read('worker.js').replaceAll('EDITION',edition).replace('HASH',hash.digest('hex').slice(0,16)).replace('FILES',json(['./',...files])))
const headers=[{source:'/(.*)',headers:[
 {key:'X-Content-Type-Options',value:'nosniff'},{key:'X-Frame-Options',value:'DENY'},
 {key:'Referrer-Policy',value:'no-referrer'},{key:'Cache-Control',value:'public, max-age=0, must-revalidate'},
 {key:'Content-Security-Policy',value:"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: blob:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; connect-src 'self'"+(online?' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firestore.googleapis.com https://www.googleapis.com':'')}
]}]
write('vercel.json',json({framework:null,headers}))
writeFileSync('vercel.'+edition+'.json',json({framework:null,installCommand:'npm ci',buildCommand:'npm run build:'+edition,outputDirectory:'dist/'+edition,headers}))
console.log(out)



