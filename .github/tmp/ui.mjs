import {chromium} from 'playwright'
const B='http://localhost:4000'
const {token}=await (await fetch(B+'/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'admin@chikisdtv.com',password:'admin123'})})).json()
const b=await chromium.launch({channel:'chrome'})
const PC={viewport:{width:1288,height:720}},CEL={viewport:{width:390,height:844},isMobile:true,hasTouch:true}
const abre=async(extra,ruta='/admin/payments')=>{const c=await b.newContext({locale:'es-CO',timezoneId:'America/Tegucigalpa',...extra});const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',e.message));await p.route(/fonts\.g/,x=>x.abort());await p.addInitScript(t=>{localStorage.setItem('token',t);localStorage.setItem('name','Administrador');localStorage.setItem('chikisdtv:asistente-voz','no');localStorage.setItem('chikisdtv:chiki','no')},token);await p.goto(B+ruta);await p.waitForSelector('[data-abrir-chiki]');await p.waitForTimeout(2500);return [c,p]}
const foto=async(p,n)=>console.log('FOTO',n,(await p.screenshot({type:'jpeg',quality:55})).toString('base64'))
const estados=p=>p.evaluate(()=>[...document.querySelectorAll('.chiki')].filter(x=>x.getClientRects().length).map(x=>x.dataset.estado).join(','))

const intenta=async(n,f)=>{try{await f()}catch(e){console.log('RESP FALLO',n,e.message.slice(0,300))}}
for(const [n,V] of [['pc',PC],['cel',CEL]]){
const c=await b.newContext({locale:'es-CO',timezoneId:'America/Tegucigalpa',...V});const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',p.url(),e.message));p.on('response',r=>{if(r.url().includes('/buscador'))r.text().then(t=>console.log('RESP indice',r.status(),t.length,/contras|usuario/i.test(t)))});await p.route(/fonts\.g/,x=>x.abort());await p.addInitScript(t=>{localStorage.setItem('token',t);localStorage.setItem('chikisdtv:asistente-voz','no')},token)
await p.goto(B+'/admin/payments');await p.waitForTimeout(3000);await foto(p,n+'-pagina')
const lista=()=>p.evaluate(()=>[...document.querySelectorAll('#busca-lista [role=option]')].map(x=>x.innerText.replace(/\n/g,' | ')+(x.getAttribute('aria-selected')==='true'?' *':'')).join(' ; '))
const abrir=async()=>{if(n==='pc')await p.keyboard.press('Control+k');else await p.locator('header').getByRole('button',{name:'Buscar cliente, cuenta o página'}).click();await p.waitForSelector('#busca-lista');await p.waitForTimeout(500)}
await intenta(n,async()=>{await abrir()
for(const q of ['G070VM','1234013','g070vm1234011','laura','bruno','fire','zz99']){await p.locator('[role=combobox]').fill(q);await p.waitForTimeout(150);console.log('RESP',n,q,'→',(await lista()).slice(0,700));if(['G070VM','bruno'].includes(q))await foto(p,n+'-'+q)}
await p.locator('[role=combobox]').fill('g070vm1234011');await p.waitForTimeout(150);await p.keyboard.press('Enter');await p.waitForTimeout(2500);console.log('RESP',n,'bodega',p.url(),await p.evaluate(()=>[...document.querySelectorAll('main input[type=search],main input')].map(x=>x.value).filter(Boolean).join(',')+' filas '+[...document.querySelectorAll('main tbody tr')].length));await foto(p,n+'-bodega')
await abrir();await p.locator('[role=combobox]').fill('g070vm1234013');await p.waitForTimeout(150);await p.keyboard.press('Enter');await p.waitForTimeout(2000);console.log('RESP',n,'vendido',p.url())
await p.goto(B+'/admin/ventas-dispositivos');await p.waitForTimeout(2000);console.log('RESP',n,'ventas filas',await p.locator('main tbody tr').count(),'desborde',await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth))})
await c.close()}
await b.close();console.log('RESP FIN')
