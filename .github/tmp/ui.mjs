import {chromium} from 'playwright'
const B='http://localhost:4000',j=async(m,u,b,t)=>(await fetch(B+'/api'+u,{method:m,headers:{'content-type':'application/json',...(t&&{authorization:'Bearer '+t})},body:b&&JSON.stringify(b)})).text()
const {token}=JSON.parse(await j('POST','/auth/login',{email:'admin@chikisdtv.com',password:'admin123'}))
const f=d=>{const x=new Date();x.setDate(x.getDate()+d);return x.toLocaleDateString('en-CA')}
const N=[['1','Ana','Rojas',-6],['2','Bruno','Diaz',2],['3','Celia','Paz',-1]]
await j('POST','/admin/cuentas-padre',{cuentaId:'M001',nombreUsuario:'u',contrasena:'c',credito:6,fechaInicio:f(-300),fechaFin:f(2)},token)
for(const [id,nombre,apellido,d] of N){await j('POST','/admin/clients/tabla-clientes',{customerId:id,nombre,apellido,movil:'3001112233',pais:'Colombia'},token)
console.log('plan',(await j('PUT','/admin/planificador/M001-'+id,{idPantalla:'M001-'+id,cuentaId:'M001',customerId:id,nombre,apellido,nickname:'nk'+id,pantallas:1,inicioReal:f(d-30),duracionReal:f(d),...(id==='1'&&{debe:true,montoDebe:20000,debeDesde:f(-40)})},token)).slice(0,60))}
const b=await chromium.launch({channel:'chrome'})
for(const [n,w,h] of [['cel',390,844],['chico',320,568],['pc',1280,900]]){
const c=await b.newContext({viewport:{width:w,height:h},hasTouch:w<500});const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',e.message));p.on('console',m=>m.type()==='error'&&console.log('CON',m.text().slice(0,160)))
await p.addInitScript(t=>{localStorage.setItem('token',t);localStorage.setItem('name','Administrador');localStorage.setItem('chikisdtv:asistente-voz','no')},token);await p.goto(B+'/admin')
const foto=async(k,o={})=>console.log('FOTO',n+'-'+k,(await p.screenshot({type:'jpeg',quality:55,...o})).toString('base64'))
await p.waitForSelector('text=Requiere tu atención',{timeout:9000});await p.waitForTimeout(1200);await p.locator('[aria-label="Cerrar saludo"], aside.chiki-saludo button[aria-label*="errar"]').first().click({timeout:1500}).catch(()=>{})
const ancho=()=>p.evaluate(()=>{const m=document.querySelector('main');return [document.documentElement.scrollWidth-innerWidth,m.scrollWidth-m.clientWidth]})
await p.locator('h2',{hasText:'Fallas y reportes'}).scrollIntoViewIfNeeded();await p.waitForTimeout(300);await foto('resumen');console.log(n,'desborde',await ancho())
if(n==='cel')console.log('ATENCION RESP',(await p.locator('section',{hasText:'Requiere tu atención'}).last().innerText()).replace(/\n/g,' | '),(await p.locator('section',{hasText:'Bajas de clientes'}).last().innerText()).replace(/\n/g,' | '))
await p.getByRole('button',{name:'Ver bajas'}).click();await p.waitForTimeout(1200);await foto('verbajas');console.log(n,'RESP bajas arriba en',await p.evaluate(()=>Math.round(document.getElementById('db-bajas').getBoundingClientRect().top)));await p.evaluate(()=>document.querySelector('main').scrollTo(0,0));await p.getByRole('tab',{name:/Fallas y bajas/}).click();await p.waitForTimeout(900);
await p.setViewportSize({width:w,height:n==='pc'?2300:3900});await p.waitForTimeout(900);await foto('tab');console.log(n,'desborde tab',await ancho())
if(n==='cel')console.log('TAB RESP',(await p.locator('main').innerText()).replace(/\n/g,' | ').slice(0,3000))
await c.close()}
await b.close()
