import {chromium} from 'playwright'
const B='http://localhost:4000',j=async(m,u,b,t)=>(await fetch(B+'/api'+u,{method:m,headers:{'content-type':'application/json',...(t&&{authorization:'Bearer '+t})},body:b&&JSON.stringify(b)})).text()
const {token}=JSON.parse(await j('POST','/auth/login',{email:'admin@chikisdtv.com',password:'admin123'}))
const f=d=>{const x=new Date();x.setDate(x.getDate()+d);return x.toLocaleDateString('en-CA')}
const N=[['1','Ana','Rojas',-6],['2','Bruno','Diaz',2],['3','Celia','Paz',-1]]
await j('POST','/admin/cuentas-padre',{cuentaId:'M001',nombreUsuario:'u',contrasena:'c',credito:6,fechaInicio:f(-300),fechaFin:f(2)},token)
for(const [id,nombre,apellido,d] of N){await j('POST','/admin/clients/tabla-clientes',{customerId:id,nombre,apellido,movil:'3001112233',pais:'Colombia'},token)
console.log('plan',(await j('PUT','/admin/planificador/M001-'+id,{idPantalla:'M001-'+id,cuentaId:'M001',customerId:id,nombre,apellido,nickname:'nk'+id,pantallas:1,inicioReal:f(d-30),duracionReal:f(d),...(id==='1'&&{debe:true,montoDebe:20000,debeDesde:f(-40)})},token)).slice(0,60))}
const b=await chromium.launch({channel:'chrome'})
for(const [n,w,h] of [['cel',390,844],['chico',320,568],['pc',1280,800]]){
const c=await b.newContext({viewport:{width:w,height:h},hasTouch:w<500});const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',e.message));p.on('console',m=>m.type()==='error'&&console.log('CON',m.text().slice(0,160)))
await p.addInitScript(t=>{localStorage.setItem('token',t);localStorage.setItem('name','Administrador');localStorage.setItem('chikisdtv:asistente-voz','no')},token);await p.goto(B+'/admin/fallas')
const foto=async(k,o={})=>console.log('FOTO',n+'-'+k,(await (o.el||p).screenshot({type:'jpeg',quality:o.q||60})).toString('base64'))
await p.waitForTimeout(1200)
const ancho=()=>p.evaluate(()=>{const m=document.querySelector('main');return [document.documentElement.scrollWidth-innerWidth,m.scrollWidth-m.clientWidth]})
await p.getByRole('tab',{name:'Guías de soporte'}).click();await p.waitForTimeout(700)
await p.setViewportSize({width:w,height:n==='pc'?1300:2300});await p.waitForTimeout(600);await foto('guias');console.log(n,'desborde',await ancho())
await p.getByRole('button',{name:/Ver los \d+ pasos/}).click();await p.getByRole('button',{name:'Imágenes'}).click()
await p.waitForSelector('section[aria-label="Imágenes del paso a paso"] img',{timeout:25000}).catch(()=>console.log('SIN imagenes'));await p.waitForTimeout(2500);console.log(n,'RESP imagenes',await p.locator('section[aria-label="Imágenes del paso a paso"] img').count())
if(n==='cel'){const u=await p.$$eval('section[aria-label="Imágenes del paso a paso"] img',l=>l.map(x=>x.src));let k=0;for(const x of u){const b=await p.evaluate(async x=>{const r=await fetch(x),q=await createImageBitmap(await r.blob()),c=document.createElement('canvas');c.width=q.width/2;c.height=q.height/2;c.getContext('2d').drawImage(q,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.75).split(',')[1]},x);console.log('FOTO','guia-'+(++k),b)}}
await p.getByRole('button',{name:/Dice aplicación no instalada/i}).click();await p.waitForTimeout(600);await foto('falla');console.log(n,'desborde',await ancho())
await c.close()}
await b.close()
