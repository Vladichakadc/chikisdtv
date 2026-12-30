import {chromium} from 'playwright'
const B='http://localhost:4000'
const {token}=await (await fetch(B+'/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'admin@chikisdtv.com',password:'admin123'})})).json()
const b=await chromium.launch({channel:'chrome'})
const PC={viewport:{width:1288,height:720}},CEL={viewport:{width:390,height:844},isMobile:true,hasTouch:true}
const abre=async(extra,ruta='/admin/payments')=>{const c=await b.newContext({locale:'es-CO',timezoneId:'America/Tegucigalpa',...extra});const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',e.message));await p.route(/fonts\.g/,x=>x.abort());await p.addInitScript(t=>{localStorage.setItem('token',t);localStorage.setItem('name','Administrador');localStorage.setItem('chikisdtv:asistente-voz','no');localStorage.setItem('chikisdtv:chiki','no')},token);await p.goto(B+ruta);await p.waitForSelector('[data-abrir-chiki]');await p.waitForTimeout(2500);return [c,p]}
const foto=async(p,n)=>console.log('FOTO',n,(await p.screenshot({type:'jpeg',quality:55})).toString('base64'))
const estados=p=>p.evaluate(()=>[...document.querySelectorAll('.chiki')].filter(x=>x.getClientRects().length).map(x=>x.dataset.estado).join(','))

const R=['planificador','clients','fallas','subscriptions','bajas','payments','plans','ventas-dispositivos','devices','cuentas-padre','costo-pantalla','proyeccion-recargas','analisis-financiero','analisis-pagos','analisis-bajas','analisis-clientes','analisis-dispositivos','analisis-inventario','analisis-costo-pantalla','retencion','gastos-y-metas','']
for(const [n,V] of [['pc',PC],['cel',CEL]]){const c=await b.newContext({locale:'es-CO',timezoneId:'America/Tegucigalpa',...V});const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',n,p.url(),e.message));await p.route(/fonts\.g/,x=>x.abort());await p.addInitScript(t=>{localStorage.setItem('token',t);localStorage.setItem('name','A');localStorage.setItem('chikisdtv:chiki','no');localStorage.setItem('chikisdtv:asistente-voz','no')},token)
for(const r of R){await p.goto(B+'/admin/'+r);await p.waitForTimeout(1900);
const tabs=await p.locator('[role=tab]').count();let vistas=[null];if(tabs)vistas=[...Array(tabs).keys()]
let k=0;for(const v of vistas){if(v!==null){await p.locator('[role=tab]').nth(v).click().catch(()=>{});await p.waitForTimeout(600)}
for(const t of await p.locator('table').all()){if(!await t.isVisible())continue;const d=await t.evaluate(t=>{const th=t.querySelector('thead th:not([data-grupo])')||t.querySelector('th'),s=getComputedStyle(th);return {tabla:t.classList.contains('tabla'),cab:s.backgroundColor,txt:s.color,filas:t.tBodies[0].rows.length,tonos:[...new Set([...t.tBodies[0].rows].map(r=>r.dataset.tono).filter(Boolean))].join(),total:!!t.tFoot,barras:t.querySelectorAll('.tabla-barra').length,cols:t.rows[t.rows.length-1].cells.length}})
console.log('RESP',n,r||'dashboard',v??'',JSON.stringify(d))
await t.evaluate(t=>t.scrollIntoView({block:'center'}));if(n==='cel')await t.evaluate(t=>{t.parentElement.scrollLeft=90});await p.waitForTimeout(250);if(k<3&&d.filas)await foto(p,n+'-'+(r||'dashboard')+'-'+k++)}}
if(n==='cel')console.log('RESP desborde',r,await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth))}
await c.close()}
{const c=await b.newContext(PC);const p=await c.newPage();await p.addInitScript(t=>localStorage.setItem('token',t),token);await p.goto(B+'/admin/planificador');await p.waitForTimeout(2500);await p.getByRole('button',{name:'Estatus Cliente'}).click();await p.waitForTimeout(1500);await foto(p,'pc-estatus');await p.goto(B+'/admin/payments');await p.waitForTimeout(2000);await p.locator('th[aria-sort]').nth(2).focus();await p.keyboard.press('Enter');await p.waitForTimeout(300);console.log('RESP teclado',await p.locator('th[aria-sort]').nth(2).getAttribute('aria-sort'))}
await b.close()
