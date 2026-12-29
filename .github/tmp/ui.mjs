import {chromium} from 'playwright'
const B='http://localhost:4000',j=async(m,u,b,t)=>(await fetch(B+'/api'+u,{method:m,headers:{'content-type':'application/json',...(t&&{authorization:'Bearer '+t})},body:b&&JSON.stringify(b)})).text()
const {token}=JSON.parse(await j('POST','/auth/login',{email:'admin@chikisdtv.com',password:'admin123'}))
const cs=JSON.parse(await j('GET','/admin/asistente/comentarios?zona=America/Tegucigalpa',null,token)).comentarios
console.log('RESP comentarios',cs.map(c=>c.tipo+': '+c.texto).join(' | ').slice(0,1500))
for(const t of ['¿cómo está el clima?','¿va a llover en Medellín?'])console.log('RESP',JSON.parse(await j('POST','/admin/asistente/mensaje',{texto:t,zona:'America/Tegucigalpa'},token)).texto)
const b=await chromium.launch({channel:'chrome'})
for(const [n,w,h] of [['cel',390,844],['chico',320,568],['pc',1280,800]]){
const c=await b.newContext({viewport:{width:w,height:h},hasTouch:w<500,isMobile:w<500,timezoneId:'America/Tegucigalpa',locale:'es-CO'});const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',e.message));p.on('console',m=>m.type()==='error'&&console.log('CON',m.text().slice(0,160)))
await p.addInitScript(t=>{localStorage.setItem('token',t);localStorage.setItem('name','Administrador');localStorage.setItem('chikisdtv:asistente-voz','no')},token)
await p.clock.install();await p.goto(B+'/admin/clients')
const foto=async q=>console.log('FOTO',n+'-'+q,(await p.screenshot({type:'jpeg',quality:65})).toString('base64'))
const pasa=async ms=>{await p.clock.runFor(ms);await p.waitForTimeout(400)}
const yo=p.getByRole('button',{name:'Hablar con Chiki'}),g=p.locator('.chiki-globo')
await p.waitForTimeout(1500);await pasa(2500);await g.waitFor({timeout:8000}).catch(()=>console.log(n,'SIN saludo'));await foto('saludo')
console.log(n,'RESP saludo',(await g.innerText().catch(()=>'-')).replace(/\n+/g,' | '))
const cajas=async()=>p.evaluate(()=>{const r=e=>{const b=document.querySelector(e)?.getBoundingClientRect();return b&&[b.left,b.right,b.top,b.bottom].map(Math.round)};return {globo:r('.chiki-globo'),chiki:r('[data-abrir-chiki]'),ancho:innerWidth,alto:innerHeight,des:document.documentElement.scrollWidth-innerWidth}})
console.log(n,'RESP cajas',JSON.stringify(await cajas()));await pasa(16000);console.log(n,'RESP globo cerrado',await g.count()===0)
let x0=(await cajas()).chiki[0];for(let i=0;i<14;i++){await pasa(1500);if(await p.locator('.chiki[data-estado="camina"]').count()){await p.waitForTimeout(700);await foto('camina');break}}
console.log(n,'RESP camino',x0,'->',(await cajas()).chiki[0])
const vistos=[];for(let i=0;i<4;i++){for(let k=0;k<30&&!(await g.count());k++){await p.mouse.move(20+k,300);await pasa(15000)}if(!(await g.count())){console.log(n,'SIN comentario',i);break}vistos.push((await g.innerText()).split('\n')[0]);await foto('com'+i);if(i===0)console.log(n,'RESP cajas',JSON.stringify(await cajas()));await pasa(15000)}
console.log(n,'RESP dijo',vistos.join(' || '))
if(w<500){await p.locator('main').evaluate(m=>m.scrollTop=300);await p.waitForTimeout(500);await foto('agachado');await pasa(2500)}
else{const r=(await yo.boundingBox());await p.mouse.move(r.x+50,r.y+50);await p.mouse.down();await p.mouse.move(r.x-250,r.y-200,{steps:8});await foto('cuelga');await p.mouse.up();await pasa(1500);console.log(n,'RESP solto',JSON.stringify((await cajas()).chiki),'chat abierto',await p.getByRole('dialog',{name:'Chiki, asistente'}).count())}
await yo.click({timeout:5000}).catch(e=>console.log('ERR click',e.message.slice(0,200)));await p.getByRole('dialog',{name:'Chiki, asistente'}).waitFor({timeout:8000}).catch(()=>console.log(n,'SIN chat'));await p.waitForTimeout(700);await foto('chat')
await p.getByRole('button',{name:'Ocultar'}).click();await p.getByRole('button',{name:'Cerrar asistente'}).click();await p.waitForTimeout(300);console.log(n,'RESP oculto: chiki',await p.locator('aside[aria-label="Chiki"]').count(),'preguntar',await p.getByRole('button',{name:'Preguntar'}).filter({visible:true}).count())
await c.close()}
await b.close()
