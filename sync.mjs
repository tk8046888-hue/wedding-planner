// A local revision and its pending edits are persisted in one atomic write.
export function plannerSync({store,read,commit,apply,report,canApply,choose,initial}){
 let state=store.get(),running=false,again=false
 function set(next){store.put(next);state=next}
 function save(data){
  if(!state)throw Error('Not initialized')
  set({...state,data,pending:true})
  report('Saved locally · sync pending')
  void sync()
 }
 async function sync(){
  if(running){again=true;return}
  running=true
  try{
   const remote=await read(state?.version)
   if(remote){
    if(!canApply()){report('Finish editing to sync');return}
    if(state?.pending){
     const choice=choose()
     if(choice==='later'){report('Conflict · open Settings to retry');return}
     if(choice==='local')set({...state,version:remote.version})
     else {apply(remote.data);set({...remote,pending:false})}
    }else{apply(remote.data);set({...remote,pending:false})}
   }
   if(!state){
    const data=initial()
    set({version:0,data,pending:true})
    apply(data)
   }
   if(state.pending){
    const sent=state
    await commit(sent.version,sent.data)
    set({...state,version:sent.version+1,pending:state.data!==sent.data})
   }
   report(state.pending?'Sync pending':'Synced')
  }catch(err){
   report(err.message==='conflict'?'Cloud changed · retry sync':err.message==='stale'?'Another tab changed this plan · reopen it':'Sync unavailable · check connection, storage and access')
  }finally{
   running=false
   if(again){again=false;void sync()}
  }
 }
 return {save,sync,start(){if(state)apply(state.data);return sync()},pending:()=>state?.pending}
}
