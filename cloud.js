import {initializeApp} from 'firebase/app'
import {initializeAuth,browserLocalPersistence,onAuthStateChanged,signInWithEmailAndPassword,createUserWithEmailAndPassword,sendPasswordResetEmail,signOut} from 'firebase/auth'
import {getFirestore,doc,getDoc,runTransaction,Bytes} from 'firebase/firestore/lite'
import {plannerSync} from './sync.mjs'

const config=FIREBASE_CONFIG
let auth,account,engine,status='Connecting…',timer,alive=true,active=false
const root=()=>document.querySelector('article')
function statusText(text){
 if(!navigator.onLine)text='Offline · reconnect to sync'
 status=text
 for(const el of document.querySelectorAll('[data-sync]'))el.textContent=text
}
function panel(content){
 root().innerHTML='<section style="max-width:440px;margin:10vh auto"><h1>Ever After</h1>'+content+'</section>'
}
function login(){
 panel(`<p>Sign in to your wedding planner</p>
 <form id="login"><label>Email<input name="email" type="email" autocomplete="email" required></label>
 <label>Password<input name="password" type="password" autocomplete="current-password" minlength="8" required></label>
 <div class="flex wrap"><button class="primary">Sign in</button><button value="create">Create account</button></div>
 <button type="button" id="reset">Reset password</button></form>
 <p role="status" id="message"></p><button class="pill" onclick="installPlanner()">Install planner</button>`)
 const form=document.querySelector('#login'),message=document.querySelector('#message')
 document.querySelector('#reset').onclick=async()=>{
  if(!form.email.reportValidity())return
  try{await sendPasswordResetEmail(auth,form.email.value.trim());message.textContent='Check your email for a reset link.'}
  catch{message.textContent='Unable to send reset email. Check the address and connection.'}
 }
 form.onsubmit=async e=>{
  e.preventDefault()
  if(active)return
  active=true
  message.textContent='Connecting…'
  const fn=e.submitter?.value==='create'?createUserWithEmailAndPassword:signInWithEmailAndPassword
  try{await fn(auth,form.email.value.trim(),form.password.value)}
  catch{message.textContent='Could not continue. Check your email, password and internet connection.'}
  finally{active=false}
 }
}
function connect(db,user,bridge){
 const uid=user.uid,key='ever-cloud:'+config.projectId+':'+uid
 const head=doc(db,'plans',uid),part=i=>doc(head,'parts',String(i))
 let last=localStorage.getItem(key)
 const check=()=>{
  if(!alive||auth.currentUser?.uid!==uid||localStorage.getItem(key)!==last)throw Error('stale')
 }
 const store={get:()=>JSON.parse(last),put(value){
  check()
  const next=JSON.stringify(value)
  localStorage.setItem(key,next)
  last=next
 }}
 async function read(version){
  check()
  if(!navigator.onLine)throw Error('Offline')
  const snapshot=await getDoc(head)
  if(!snapshot.exists()){
   if(version)throw Error('Missing remote plan')
   return null
  }
  const meta=snapshot.data()
  if(meta.version===version)return null
  if(meta.count<1||meta.count>16)throw Error('Invalid size')
  const chunks=await Promise.all(Array.from({length:meta.count},(_,i)=>getDoc(part(i))))
  const data=new TextDecoder(),pieces=[]
  for(const chunk of chunks){
   const value=chunk.data()
   if(value.version!==meta.version)throw Error('conflict')
   pieces.push(data.decode(value.data.toUint8Array(),{stream:true}))
  }
  check()
  return {version:meta.version,data:pieces.join('')+data.decode()}
 }
 async function commit(base,text){
  const bytes=new TextEncoder().encode(text),size=512000,count=Math.ceil(bytes.length/size),version=base+1
  if(count>16)throw Error('Too large')
  await runTransaction(db,async tx=>{
   const old=(await tx.get(head)).data()
   check()
   if((old?.version||0)!==base)throw Error('conflict')
   tx.set(head,{version,count})
   for(let i=0;i<count;i++)tx.set(part(i),{version,data:Bytes.fromUint8Array(bytes.slice(size*i,size*(i+1)))})
   for(let i=count;i<(old?.count||0);i++)tx.delete(part(i))
  })
 }
 engine=plannerSync({store,read,commit,initial:bridge.initial,apply:text=>{check();bridge.apply(text)},report:statusText,
  canApply:()=>!document.querySelector('dialog').open&&!document.activeElement.closest('form'),
  choose:()=>{
   if(!confirm('This plan changed on another device. Resolve now? Cancel to export your local backup first.'))return 'later'
   if(confirm('Use the cloud copy and discard pending local changes?'))return 'remote'
   return confirm('Replace the cloud copy with this device’s plan?')?'local':'later'
  }})

 function retry(){
  if(!alive||document.hidden||!navigator.onLine)return
  void engine.sync()
 }

 // Background refresh only while this planner is visible.
 timer=setInterval(()=>{if(!status.startsWith('Conflict'))retry()},60000)
 window.addEventListener('online',retry)
 window.addEventListener('offline',()=>statusText('Offline · changes saved locally'))
 window.addEventListener('storage',e=>{if(e.key===key&&alive)statusText('Another tab changed this plan · reopen it')})
 engine.start()
}
window.cloud={
 start(bridge){
  if(!config.apiKey){panel('<p>Online setup required. Configure Firebase and rebuild before deployment.</p><button class="pill" onclick="installPlanner()">Install planner</button>');return}
  const app=initializeApp(config)
  auth=initializeAuth(app,{persistence:browserLocalPersistence})
  panel('<p>Opening planner…</p>')
  onAuthStateChanged(auth,user=>{
   if(account&&account.uid!==user?.uid){alive=false;location.reload();return}
   if(!user){login();return}
   account=user
   panel('<p data-sync>Loading your plan…</p><button onclick="cloud.retry()">Retry</button><button onclick="cloud.logout()">Sign out</button>')
   try{connect(getFirestore(app),user,bridge)}catch{statusText('Cannot open local storage. Check browser settings.')}
  })
 },
 save(text){if(new TextEncoder().encode(text).length>8192000)throw Error('Too large');engine.save(text)},
 retry(){return engine?.sync()},
 settings(){return '<h2>Online account</h2><p>'+bridgeEmail()+'</p><p data-sync role="status">'+status+'</p><div class="flex wrap"><button class="pill" onclick="cloud.retry()">Sync now</button><button onclick="cloud.logout()">Sign out</button></div><br>'},
 async logout(){
  if(engine?.pending()&&!confirm('Some changes are pending. Sign out and keep pending data on this device for your next login?'))return
  alive=false;clearInterval(timer)
  const cacheKey='ever-cloud:'+config.projectId+':'+account.uid
  if(engine&&!JSON.parse(localStorage.getItem(cacheKey))?.pending)localStorage.removeItem(cacheKey)
  await signOut(auth);location.reload()
 }
}
function bridgeEmail(){const span=document.createElement('span');span.textContent=account.email;return span.innerHTML}

