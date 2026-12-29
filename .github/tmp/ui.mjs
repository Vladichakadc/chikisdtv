import {chromium} from 'playwright'
const B='http://localhost:4000',j=async(m,u,b,t)=>(await fetch(B+'/api'+u,{method:m,headers:{'content-type':'application/json',...(t&&{authorization:'Bearer '+t})},body:b&&JSON.stringify(b)})).text()
const {token}=JSON.parse(await j('POST','/auth/login',{email:'admin@chikisdtv.com',password:'admin123'}))
const hoy=new Date().toLocaleDateString('en-CA')
for(const [id,nombre,apellido] of [['1','Ana','Rojas'],['2','Bruno','Diaz'],['3','Celia','Paz']])await j('POST','/admin/clients/tabla-clientes',{customerId:id,nombre,apellido,movil:'300111223'+id,pais:'Colombia'},token)
const f=d=>{const x=new Date();x.setDate(x.getDate()+d);return x.toLocaleDateString('en-CA')}
await j('POST','/admin/cuentas-padre',{cuentaId:'M001',nombreUsuario:'u',contrasena:'c',credito:6,fechaInicio:f(-300),fechaFin:f(20)},token)
for(const [id,nombre,apellido] of [['1','Ana','Rojas'],['2','Bruno','Diaz'],['3','Celia','Paz']])console.log('plan',(await j('PUT','/admin/planificador/M001-'+id,{idPantalla:'M001-'+id,cuentaId:'M001',customerId:id,nombre,apellido,nickname:'nk'+id,pantallas:1,inicioReal:f(-5),duracionReal:f(25)},token)).slice(0,50))
console.log('RESP falla',(await j('POST','/admin/fallas-cuenta',{cuentas:['M003'],cuentaId:'M003',tipo:'Sin señal',fecha:hoy},token)).slice(0,120))
const b=await chromium.launch({channel:'chrome'})
for(const [n,w,h] of [['cel',390,844],['chico',320,568],['pc',1280,800]]){
const c=await b.newContext({viewport:{width:w,height:h},hasTouch:w<500});const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',e.message));p.on('console',m=>m.type()==='error'&&console.log('CON',m.text().slice(0,160)))
await p.addInitScript(t=>{localStorage.setItem('token',t);localStorage.setItem('name','Administrador');localStorage.setItem('chikisdtv:asistente-voz','no');window.__u=[];window.open=u=>{window.__u.push(u);return{}}},token);await p.goto(B+'/admin')
const foto=async q=>console.log('FOTO',n+'-'+q,(await p.screenshot({type:'jpeg',quality:65})).toString('base64'))
await p.waitForTimeout(1500);await p.getByRole('button',{name:/Preguntar|asistente/i}).last().click();await p.waitForTimeout(2500)
let post=[];p.on('request',r=>{if(r.method()==='POST'&&r.url().includes('avisos'))post.push(r.postData())})
const di=async t=>{await p.getByLabel(/Escribe tu p/).fill(t);await p.getByRole('button',{name:'Enviar',exact:true}).click();await p.waitForTimeout(1800)}
await di('envíale la solución a Bruno Diaz');const s=p.getByLabel('Mensaje de la falla').last();await s.waitFor();await foto('sol')
const caja=s.locator('textarea');console.log(n,'RESP pasos',(await caja.inputValue()).slice(0,330).replace(/\n+/g,' | '))
console.log(n,'desborde',await s.evaluate(e=>[e.scrollWidth-e.clientWidth,...[...e.querySelectorAll('button')].filter(x=>x.scrollWidth>x.clientWidth+1).map(x=>x.innerText)]))
await s.getByRole('button',{name:'Lo revisamos'}).click();console.log(n,'RESP recibido',(await caja.inputValue()).slice(0,170).replace(/\n+/g,' | '))
await caja.fill('Hola editado');await s.getByRole('button',{name:'Abrir WhatsApp'}).click();await p.waitForTimeout(700)
console.log(n,'RESP estado',await s.getByRole('status').first().innerText(),'| url',(await p.evaluate(()=>window.__u.at(-1)))||'(copiado)','| post',post.join(' '))
await s.getByRole('button',{name:'Ya quedó'}).click();await p.waitForTimeout(300);await s.scrollIntoViewIfNeeded();await foto('quedo')
await di('avísales a los clientes de la cuenta M003 de la falla');const g=p.getByLabel('Mensaje de la falla').last();await p.waitForTimeout(300);await foto('cuenta')
console.log(n,'RESP cuenta',(await g.innerText()).replace(/\n+/g,' | ').slice(0,300));await g.getByRole('button',{name:'Siguiente'}).click();console.log(n,'RESP sigue',(await g.innerText()).match(/Cliente \d de \d[^\n]*/)?.[0])
await di('¿a quién le avisé de las fallas?');await foto('lista')
await c.close()}
await b.close()
