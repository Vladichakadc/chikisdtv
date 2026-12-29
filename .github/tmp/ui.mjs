import {chromium} from 'playwright'
const B='http://localhost:4000'
const {token}=await (await fetch(B+'/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'admin@chikisdtv.com',password:'admin123'})})).json()
const b=await chromium.launch({channel:'chrome'})
const abre=async(extra)=>{const c=await b.newContext({locale:'es-CO',timezoneId:'America/Tegucigalpa',...extra});const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',e.message));await p.addInitScript(t=>{localStorage.setItem('token',t);localStorage.setItem('name','Administrador');localStorage.setItem('chikisdtv:asistente-voz','no')},token);return [c,p]}
const PC={viewport:{width:1288,height:669}},CEL={viewport:{width:390,height:844},isMobile:true,hasTouch:true}
const foto=async(p,n,clip)=>console.log('FOTO',n,(await p.screenshot({type:'jpeg',quality:65,...(clip&&{clip})})).toString('base64'))

const entra=(password)=>fetch(B+'/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'admin@chikisdtv.com',password})}).then(r=>r.status)
console.log('RESP intentos',await entra('mala'),await entra('mala'),await entra('mala'),await entra('mala'),await entra('mala'))
const flujo=async(n,extra,que)=>{const [c,p]=await abre(extra);await p.goto(B+'/admin/payments');await p.locator('[data-abrir-chiki]').first().click();const d=p.getByRole('dialog',{name:'Chiki, asistente'});await d.waitFor()
const di=async t=>{await d.getByLabel('Escribe tu pregunta').fill(t);await p.keyboard.press('Enter')}
await di('Recuérdame '+que+' en 1 minuto');await d.getByRole('button',{name:'Confirmar'}).click();await d.getByText('te lo recuerdo').waitFor();await foto(p,n+'-confirmado')
await di('Recuérdame llamar a la bodega el viernes a las 3');await d.getByRole('button',{name:'Confirmar'}).last().click();await d.getByText('te lo recuerdo').nth(1).waitFor()
await di('¿qué recordatorios tengo?');await d.getByRole('button',{name:/^Hecho:/}).first().waitFor();await p.waitForTimeout(400);await foto(p,n+'-lista');await d.getByRole('button',{name:'Cerrar asistente'}).click()
const av=p.getByRole('region',{name:'Recordatorios'}),mio=av.getByText(que,{exact:false}).first();const t0=Date.now();await mio.waitFor({timeout:100000});console.log(n,'RESP avisó a los',Math.round((Date.now()-t0)/1000),'s');await p.waitForTimeout(500);await foto(p,n+'-aviso')
await av.locator('div',{hasText:que}).getByRole('button',{name:'En 1 hora'}).first().click();await mio.waitFor({state:'detached',timeout:8000});console.log(n,'RESP aplazado y sin aviso; desborde',await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth))
await p.goto(B+'/admin/change-password');const s=p.getByRole('region',{name:'Ingresos recientes'});await s.waitFor();await s.scrollIntoViewIfNeeded();await p.waitForTimeout(900);console.log(n,'RESP seguridad',(await s.innerText()).replace(/\n+/g,' | ').slice(0,420),'desborde',await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth));await foto(p,n+'-seguridad');await c.close()}
await flujo('pc',PC,'pagar la recarga');await flujo('cel',CEL,'revisar los pagos')
await b.close()
