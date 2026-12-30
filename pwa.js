let deferredInstall
window.addEventListener('beforeinstallprompt',event=>{
 event.preventDefault()
 deferredInstall=event
})
window.addEventListener('appinstalled',()=>{deferredInstall=null;modal.close()})
if(location.protocol!=='file:'&&'serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>console.warn('Offline cache unavailable'))
async function installPlanner(){
 if(deferredInstall){
  const prompt=deferredInstall
  deferredInstall=null
  await prompt.prompt()
  return
 }
 modal.innerHTML='<h2>Install planner</h2><p>On iPhone or iPad, open in Safari and choose Share → Add to Home Screen.</p><p>In Chrome or Edge, choose Install app or Add to Home screen in the browser menu. In Safari on Mac, choose File → Add to Dock.</p><p>If already installed, launch from your home screen or applications.</p>'+btn('Close','modal.close()','','primary')
 modal.showModal()
}
function editionSettings(){
 const install=location.protocol==='file:'?'':btn('Install planner','installPlanner()','download')
 if(edition==='online')return cloud.settings()+install
 if(edition==='demo')return '<p>Free demo · Sample edits last for this tab. Documents, inspiration boards, seating charts and exports are in the full planner.</p>'+install
 return '<p>Buyer version · Saved in this browser.</p>'+install
}
function demoLocked(k){
 if(edition!=='demo'||!['Documents','Inspiration','Seating Chart','Export'].includes(k))return false
 alert('This feature is available in the full planner.')
 return true
}

