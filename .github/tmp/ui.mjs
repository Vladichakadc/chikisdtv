import {chromium} from 'playwright'
const B='http://localhost:4000'
const {token}=await (await fetch(B+'/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'admin@chikisdtv.com',password:'admin123'})})).json()
const b=await chromium.launch({channel:'chrome'})
const PC={viewport:{width:1288,height:720}},CEL={viewport:{width:390,height:844},isMobile:true,hasTouch:true}
const abre=async(extra,ruta='/admin/payments')=>{const c=await b.newContext({locale:'es-CO',timezoneId:'America/Tegucigalpa',...extra});const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',e.message));await p.route(/fonts\.g/,x=>x.abort());await p.addInitScript(t=>{localStorage.setItem('token',t);localStorage.setItem('name','Administrador');localStorage.setItem('chikisdtv:asistente-voz','no')},token);await p.goto(B+ruta);await p.waitForSelector('[data-abrir-chiki]');await p.waitForTimeout(2500);return [c,p]}
const foto=async(p,n)=>console.log('FOTO',n,(await p.screenshot({type:'jpeg',quality:62})).toString('base64'))
const estados=p=>p.evaluate(()=>[...document.querySelectorAll('.chiki')].filter(x=>x.getClientRects().length).map(x=>x.dataset.estado).join(','))
for(const [n,V] of [['pc',PC],['cel',CEL]]){
const [c,p]=await abre(V);console.log('RESP',n,'al abrir',await estados(p));await foto(p,n+'-pagina')
await p.evaluate(()=>document.querySelector('[data-abrir-chiki]').click());await p.waitForSelector('[role=dialog]');await p.waitForTimeout(1200);await foto(p,n+'-chat')
const di=async(t)=>{const k=await p.locator('[data-pregunta]').count();await p.fill('[aria-label="Escribe tu pregunta"]',t);await p.keyboard.press('Enter');await p.waitForFunction(k=>document.querySelectorAll('[data-pregunta]').length>k&&!/Consultando…/.test(document.querySelector('[role=dialog]').innerText),k,{timeout:20000});await p.waitForTimeout(900);console.log('RESP',n,t,'->',await estados(p),'fiesta',await p.locator('[data-fiesta]').count(),'|',(await p.locator('[aria-live] ').first().innerText()).split('\n').slice(-14).join(' / ').slice(0,420))}
await di('hola');await foto(p,n+'-hola');await di('¿Qué fallas hay abiertas?');await di('¿Quién me debe?');await p.waitForTimeout(4200);console.log('RESP',n,'al rato',await estados(p));await foto(p,n+'-rato')
await di('¿En qué superamos el año pasado?');await p.waitForTimeout(1300);await foto(p,n+'-fiesta');await p.waitForTimeout(6500);console.log('RESP',n,'terminó la fiesta',await p.locator('[data-fiesta]').count())

console.log('RESP desborde',n,await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth));await c.close()}
{const [c,p]=await abre(PC,'/admin/analisis-pagos');let vio=0;for(let i=0;i<45&&!vio;i++){vio=await p.locator('[data-fiesta]').count();await p.waitForTimeout(1000)}console.log('RESP fiesta sola',vio,await estados(p),(await p.locator('.chiki-globo').innerText().catch(()=>'')).replace(/\n/g,' / '));await p.waitForTimeout(1600);await foto(p,'sola')
await p.keyboard.press('Escape');await p.waitForTimeout(1500);await p.locator('main button').first().click();await p.waitForTimeout(300);console.log('RESP botón de la página',await estados(p));await c.close()}
{const [c,p]=await abre(CEL,'/admin/analisis-pagos');await p.waitForSelector('[data-fiesta]',{timeout:40000}).catch(()=>console.log('RESP cel sin fiesta'));await p.waitForTimeout(1500);await foto(p,'cel-sola');await p.waitForTimeout(16000);await p.reload();await p.waitForTimeout(25000);console.log('RESP al recargar repite fiesta',await p.locator('[data-fiesta]').count(),await p.locator('.chiki-globo').innerText().catch(()=>'sin globo'));await c.close()}
await b.close()
