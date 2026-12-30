const cacheName='ever-buyer-wedding-planner-ac741dae1f81b2ec'
const files=[
  "./",
  "index.html",
  "manifest.webmanifest",
  "icon-180.png",
  "icon-192.png",
  "icon-512.png",
  "LICENSE.txt",
  "OFL.txt"
]
const urls=new Set(files.map(file=>new URL(file,self.registration.scope).href))
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const cache=await caches.open(cacheName)
 await cache.addAll(files.map(file=>new Request(file,{cache:'reload'})))
})()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const name of await caches.keys())if(name.startsWith('ever-buyer-wedding-planner-')&&name!==cacheName)await caches.delete(name)
 await self.clients.claim()
})()))
self.addEventListener('fetch',e=>{
 const req=e.request
 if(req.method!=='GET')return
 const url=new URL(req.url)
 if(url.origin!==location.origin)return
 if(req.mode==='navigate'&&['/wedding-planner/','/wedding-planner/index.html'].includes(url.pathname))url.search=''
 if(!urls.has(url.href))return
 e.respondWith(caches.open(cacheName).then(async cache=>await cache.match(url.href)||fetch(req)))
})
