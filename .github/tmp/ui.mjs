import {chromium} from 'playwright'
const B='http://localhost:4000'
const {token}=await (await fetch(B+'/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'admin@chikisdtv.com',password:'admin123'})})).json()
const b=await chromium.launch({channel:'chrome'})
const c=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'es-CO'});const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',e.message))
await p.addInitScript(t=>{localStorage.setItem('token',t);localStorage.setItem('name','Administrador');localStorage.setItem('chikisdtv:asistente-voz','no')},token)
await p.goto(B+'/admin/fallas?vista=guias');const s=p.locator('#guia-elegida');await s.waitFor()
let k=0
for(const t of ['Fire TV: el control no responde','Fire TV: el televisor no lo detecta','Fire TV: se reinicia o se calienta']){
await s.selectOption(t);await p.getByRole('button',{name:'Imágenes',exact:true}).click();if(t.includes('control'))await p.getByText('Sin micrófono',{exact:true}).click();const l=p.getByRole('link',{name:/Ver la imagen/});await l.first().waitFor({timeout:60000});await p.waitForTimeout(4000);const n=await l.count();console.log('RESP',t,n,'imagenes')
for(let i=0;i<Math.min(n,2);i++){const u=await l.nth(i).getAttribute('href');const d=await p.evaluate(async u=>{const im=new Image();im.src=u;await im.decode();const c=document.createElement('canvas');c.width=im.width/2;c.height=im.height/2;c.getContext('2d').drawImage(im,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.75)},u);console.log('FOTO','g'+(k++),d.split(',')[1])}}
console.log('FOTO','pag',(await p.screenshot({type:'jpeg',quality:70})).toString('base64'))
await b.close()
