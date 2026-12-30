cloud.start({
 initial(){
  const fresh=blank()
  Object.assign(fresh.Settings,{Names:'Our Wedding','Wedding date':'',Venue:'To be decided',Budget:0,'Monthly limit':0,'Savings goal':0,'Opening debt':0})
  return JSON.stringify(fresh)
 },
 apply(text){
  const plan=JSON.parse(text)
  if(!plan.Settings?.Names||!Object.keys(fields).every(k=>k==='Settings'||Array.isArray(plan[k])))throw Error('Invalid cloud plan')
  const before=d
  try{d=plan;render();previous=text}catch(error){d=before;throw error}
 }
})
