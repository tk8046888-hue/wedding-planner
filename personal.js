const themes={
 Sage:['#34483b','#f8f5ef','#a27b43','#819678'],
 Blush:['#794553','#fbf1f1','#995464','#be8696'],
 Lavender:['#544568','#f4f1fa','#785b94','#9c88b8'],
 Coastal:['#264f68','#eff6fa','#3d7090','#739db6'],
 Mocha:['#624536','#f7efe6','#946341','#ac856b'],
 Olive:['#485027','#f4f5e9','#817036','#89935f']
}
function branding(){
 const s=d.Settings,name=s.Planner||'Ever After'
 document.body.classList.toggle('dark',s.Mode==='Dark')
 document.title=name+' • Wedding Planner'
 const palette=themes[Object.hasOwn(themes,s.Theme)?s.Theme:'Sage']
 ;['--green','--paper','--gold','--accent'].forEach((key,i)=>document.body.style.setProperty(key,palette[i]))
 $('.brand div').firstChild.textContent=name
 if(s.Logo==='hidden')$('.brand svg').remove()
 else if(s.Logo?.startsWith('data:image/png;base64,')){
 let logo=new Image();logo.src=s.Logo;logo.alt='Planner logo';$('.brand svg').replaceWith(logo)
 }
}
function appearance(){
 const s=d.Settings
 return card('palette','Appearance',`<div><div class="mode" role="group" aria-label="Display mode">
<button aria-pressed="${s.Mode!=='Dark'}" onclick="d.Settings.Mode='Light';save()">${icon('sun')}Light</button>
<button aria-pressed="${s.Mode==='Dark'}" onclick="d.Settings.Mode='Dark';save()">${icon('moon')}Dark</button>
</div></div><form id="brandForm" onsubmit="event.preventDefault();d.Settings.Planner=this.planner.value.trim();save()">
 <label>Planner name<input name="planner" maxlength="42" value="${esc(s.Planner||'Ever After')}" required pattern=".*\\S.*"></label><button class="primary">Save name</button></form>
 <h3 style="margin-top:22px">Planner logo</h3>
 <div class="flex wrap" style="margin:14px 0">${$('.brand').firstElementChild.tagName==='DIV'?'Logo hidden':$('.brand').firstElementChild.outerHTML}
 <button class="pill" onclick="document.getElementById('logoFile').click()">${icon('upload')}Upload logo</button>
 <input hidden type=file id=logoFile accept="image/*" onchange="uploadLogo(this.files[0])">
 ${s.Logo!=='hidden'?btn('Remove logo',"d.Settings.Logo='hidden';save()",'trash-2',''):''}
 ${s.Logo?btn('Restore rings',"delete d.Settings.Logo;save()",'rotate-ccw',''):''}</div>
 <h3>Themes</h3><div class="flex wrap" style="margin-top:14px">${Object.entries(themes).map(([name,colors])=>`<button class="pill theme" aria-pressed="${name===(s.Theme||'Sage')}" onclick="d.Settings.Theme='${name}';save()"><span style="background:${colors[0]}"></span>${name}</button>`).join('')}</div>`)
}
async function uploadLogo(file){
 if(!file)return
 try{
 const img=new Image();img.src=await readFile(file);await img.decode()
 const canvas=document.createElement('canvas'),scale=Math.min(1,320/Math.max(img.width,img.height))
 canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale))
 canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height)
 d.Settings.Logo=canvas.toDataURL();save()
 }catch{alert('Please choose a readable image such as a PNG or JPG.')}
}
function clearDate(){if(confirm('Clear the wedding date and hide the countdown? Your tasks and appointments will stay in place.')){d.Settings['Wedding date']='';save()}}


