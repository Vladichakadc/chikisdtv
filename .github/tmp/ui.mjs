import {chromium} from 'playwright'
const B='http://localhost:4000'
const {token}=await (await fetch(B+'/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'admin@chikisdtv.com',password:'admin123'})})).json()
const b=await chromium.launch({channel:'chrome'})
const PC={viewport:{width:1288,height:720}},CEL={viewport:{width:390,height:844},isMobile:true,hasTouch:true}
const abre=async(extra,ruta='/admin/payments')=>{const c=await b.newContext({locale:'es-CO',timezoneId:'America/Tegucigalpa',...extra});const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',e.message));await p.route(/fonts\.g/,x=>x.abort());await p.addInitScript(t=>{localStorage.setItem('token',t);localStorage.setItem('name','Administrador');localStorage.setItem('chikisdtv:asistente-voz','no')},token);await p.goto(B+ruta);await p.waitForSelector('[data-abrir-chiki]');await p.waitForTimeout(2500);return [c,p]}
const foto=async(p,n)=>console.log('FOTO',n,(await p.screenshot({type:'jpeg',quality:62})).toString('base64'))
const estados=p=>p.evaluate(()=>[...document.querySelectorAll('.chiki')].filter(x=>x.getClientRects().length).map(x=>x.dataset.estado).join(','))
for(const [n,V] of [['pc',PC],['cel',CEL]]){
const [c,p]=await abre(V,'/admin/fallas');await p.evaluate(()=>{window.vistos=[];new MutationObserver(()=>{const e=document.querySelector('.chiki')?.dataset.estado;if(e&&window.vistos.at(-1)!==e)window.vistos.push(e)}).observe(document.body,{subtree:true,attributes:true,attributeFilter:['data-estado'],childList:true})})
for(let i=0;i<70;i++){await p.waitForTimeout(1000);if(await p.locator('.chiki[data-estado=monitorea],.chiki[data-estado=servidor],.chiki[data-estado=consola],.chiki[data-estado=conecta]').count()){await p.waitForTimeout(900);break}}
await foto(p,n+'-fallas');console.log('RESP',n,'en la página',await p.evaluate(()=>window.vistos.join(' ')))
await p.evaluate(()=>document.querySelector('[data-abrir-chiki]').click());await p.waitForSelector('[role=dialog]');await p.waitForTimeout(800)
const di=async(t,f)=>{const k=await p.locator('[data-pregunta]').count();await p.fill('[aria-label="Escribe tu pregunta"]',t);await p.keyboard.press('Enter');await p.waitForFunction(k=>document.querySelectorAll('[data-pregunta]').length>k&&!/Consultando…/.test(document.querySelector('[role=dialog]').innerText),k,{timeout:20000});await p.waitForTimeout(1000);console.log('RESP',n,t,'->',await estados(p));if(f)await foto(p,n+'-'+f)}
await di('¿Qué fallas hay abiertas?','abiertas');await di('Centro de operaciones');await di('a un cliente se le congela la imagen','soporte');await di('¿Qué cuentas padre vencen?','padre');await di('¿hay copias de seguridad?');await di('¿quién inició sesión?');await di('no hay señal');await di('ya funciona')
console.log('RESP desborde',n,await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth));await c.close()}
await b.close()
