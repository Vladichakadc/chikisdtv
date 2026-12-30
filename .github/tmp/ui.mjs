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
await intenta(n+' abrir',async()=>{await abrir();console.log('RESP',n,'foco',await p.evaluate(()=>document.activeElement.getAttribute('role')),'|',await lista());await foto(p,n+'-vacio')
for(const q of ['cliente 2','cliente','M1','m001-2','bajas','contraseña','300','zzzz','cliente 24','laura','3001234512']){await p.locator('[role=combobox]').fill(q);await p.waitForTimeout(150);console.log('RESP',n,q,'→',(await lista()).slice(0,420));if(['cliente 24','laura','cliente 2'].includes(q))await foto(p,n+'-'+q.replace(' ',''))}
await p.keyboard.press('Escape');await p.waitForTimeout(200);console.log('RESP',n,'cerrado',await p.locator('#busca-lista').count())})
await intenta(n+' cliente',async()=>{await abrir();await p.locator('[role=combobox]').fill('cliente 40');await p.waitForTimeout(150);if(n==='pc')await p.keyboard.press('Enter');else await p.locator('#busca-0').click();await p.waitForTimeout(1500);console.log('RESP',n,'abrio',p.url())})
await intenta(n+' cuenta',async()=>{await abrir();await p.locator('[role=combobox]').fill('m1');await p.waitForTimeout(150);await p.keyboard.press('Enter');await p.waitForTimeout(2500);console.log('RESP',n,'cuenta',p.url(),await p.evaluate(()=>[...document.querySelectorAll('main input')].map(x=>x.value).filter(Boolean).join(',')));await foto(p,n+'-cuenta')})
await intenta(n+' flechas',async()=>{await abrir();await p.keyboard.press('ArrowDown');await p.keyboard.press('ArrowDown');console.log('RESP',n,'flechas',await lista());await p.keyboard.press('Escape')})
await intenta(n+' chiki',async()=>{await abrir();await p.locator('[role=combobox]').fill('quien me debe');await p.waitForTimeout(150);await p.getByText('Preguntarle a Chiki').click();await p.waitForTimeout(3500);console.log('RESP',n,'chiki',(await p.locator('[role=dialog]').last().innerText()).replace(/\n/g,' ').slice(-260));await foto(p,n+'-chiki')})
await intenta(n+' menu',async()=>{if(n==='cel'){await p.goto(B+'/admin');await p.waitForTimeout(2500);await p.getByRole('button',{name:'Abrir menú'}).click();await p.waitForTimeout(600);await foto(p,'cel-menu')}else{await p.goto(B+'/admin');await p.waitForTimeout(2500);await p.getByRole('button',{name:'Colapsar menú'}).click();await p.waitForTimeout(600);await foto(p,'pc-contraido')}
console.log('RESP desborde',n,await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth))})
await c.close()}
await b.close();console.log('RESP FIN')
