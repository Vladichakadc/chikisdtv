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
await p.addInitScript(t=>{localStorage.setItem('token',t);localStorage.setItem('name','Administrador');localStorage.setItem('chikisdtv:asistente-voz','no')},token);await p.goto(B+'/admin/plans')
const S='section[role=dialog]',foto=async k=>console.log('FOTO',n+'-'+k,(await p.screenshot({type:'jpeg',quality:60})).toString('base64'))
await p.waitForSelector('aside.chiki-saludo',{timeout:6000}).catch(()=>{});await p.locator('aside.chiki-saludo [aria-label="Hablar con Chiki"]').click()
await p.waitForSelector('section[aria-label="Para hoy"]',{timeout:6000});await p.waitForTimeout(500);await foto('hoy')
console.log(n,'HOY',(await p.locator('section[aria-label="Para hoy"]').innerText()).replace(/\n/g,' | '),'desborde',await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth))
await p.locator('section[aria-label="Para hoy"] button',{hasText:'podrían irse'}).click();await p.waitForSelector(S+' [aria-label="No me sirvió"]');await p.waitForTimeout(500);await foto('riesgo')
console.log(n,'RESP',(await p.locator(S+' [aria-live=polite]').innerText()).replace(/\n/g,' | ').slice(-700))
await p.locator(S+' [aria-label="No me sirvió"]').click();await p.waitForTimeout(500);await foto('pulgar');console.log(n,'PULGAR',(await p.locator(S+' [aria-live=polite]').innerText()).includes('Guardé la pregunta'),await p.locator(S+' [aria-label="Me sirvió"]').isDisabled());await c.close()}
console.log('sin sesion',(await fetch(B+'/api/admin/asistente/resumen')).status,(await fetch(B+'/api/admin/asistente/opinion',{method:'POST'})).status,'mala',await j('POST','/admin/asistente/opinion',{intencion:'__proto__',util:true},token))
console.log('OPIN',(await j('POST','/admin/asistente/mensaje',{texto:'¿qué tal tus respuestas?'},token)).slice(0,300));await b.close()
