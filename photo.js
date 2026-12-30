function changePhoto(){
modal.innerHTML='<h2>Wedding photo</h2><img class="preview" alt="Current wedding photo"><label>Choose a new photo<input type="file" accept="image/*"></label><div class="flex wrap">'+btn('Restore original','setPhoto("")'.replace('""',"''"),'rotate-ccw','pill')+btn('Cancel','modal.close()','','push')+'<button class="primary" id="applyPhoto" disabled>Save photo</button></div>'
const preview=modal.querySelector('img'),apply=$('#applyPhoto')
preview.src=d.Settings.Cover||defaultPhoto
modal.querySelector('input').onchange=async e=>{
apply.disabled=true
let f=e.target.files[0]
if(!f)return
try{
let src=await preparePhoto(f)
preview.src=src
apply.onclick=()=>setPhoto(src)
apply.disabled=false
}catch{alert('Please choose a readable image, such as a JPG or PNG.')}
}
icons();modal.showModal()
}
function setPhoto(src){d.Settings.Cover=src;modal.close();save()}
async function preparePhoto(f){
let img=new Image()
img.src=await readFile(f)
await img.decode()
let canvas=document.createElement('canvas'),scale=Math.min(1,2000/Math.max(img.width,img.height))
canvas.width=Math.max(1,Math.round(img.width*scale))
canvas.height=Math.max(1,Math.round(img.height*scale))
canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height)
return canvas.toDataURL('image/jpeg',.86)
}
