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
await p.waitForTimeout(1500)
await p.getByRole('button',{name:/Preguntar|asistente/i}).last().click();await p.waitForTimeout(6000)
const q=[['centro','muéstrame el centro de operaciones'],['disp','gráfica de disponibilidad del servicio'],['calor','mapa de calor de fallas'],['flujo','gráfica de fallas arregladas'],['cuentas','estado de las cuentas'],['tipo','gráfica de fallas por tipo']]
for(const [k,t] of q){const caja=p.locator('form textarea, form input[type=text], form input:not([type])').last();await caja.fill(t);await caja.press('Enter');await p.waitForTimeout(3500);await foto(k)
console.log(n,k,'desborde',await p.evaluate(()=>{const d=document.documentElement;return [d.scrollWidth-innerWidth,[...document.querySelectorAll('figure')].map(f=>f.scrollWidth-f.clientWidth)]}))}
await c.close()}
await b.close()
