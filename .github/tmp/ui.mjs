import {chromium,webkit,devices} from 'playwright'
const B='http://localhost:4000'
const {token}=await (await fetch(B+'/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'admin@chikisdtv.com',password:'admin123'})})).json()
const intenta=async(n,f)=>{try{await f()}catch(e){console.log('RESP FALLO',n,e.message.slice(0,400))}}
const foto=async(p,n)=>console.log('FOTO',n,(await p.screenshot({type:'jpeg',quality:50})).toString('base64'))
const inicio=t=>{localStorage.setItem('token',t);localStorage.setItem('chikisdtv:asistente-voz','no');localStorage.setItem('chikisdtv:chiki','no');window.__largas=[];try{new PerformanceObserver(l=>l.getEntries().forEach(e=>window.__largas.push(Math.round(e.duration)))).observe({type:'longtask',buffered:true})}catch{}}
const b=await chromium.launch({channel:'chrome'})
const nueva=async(freno=4)=>{const c=await b.newContext({locale:'es-CO',timezoneId:'America/Tegucigalpa',viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2,userAgent:devices['Pixel 7'].userAgent});const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',p.url(),e.message));await p.addInitScript(inicio,token);const s=await c.newCDPSession(p);await s.send('Emulation.setCPUThrottlingRate',{rate:freno});return {c,p,s}}
const dedo=async(s,de,a,x=195)=>{await s.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y:de}]});for(let i=1;i<=12;i++){await s.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:de+(a-de)*i/12}]})}await s.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}



await intenta('trm',async()=>{
const api=async(q='')=>JSON.stringify(await (await fetch(B+'/api/admin/inventario-equipos/trm'+q,{headers:{authorization:'Bearer '+token}})).json());
console.log('RESP api hoy',await api(),'| 30 dic',await api('?fecha=2026-12-30'),'| mala',await api("?fecha=x'1"));
const wk=await webkit.launch();
for(const [cel,nav,opc] of [[true,wk,{...devices['iPhone 13'],defaultBrowserType:undefined}],[false,b,{viewport:{width:1360,height:900}}]]){
 const c=await nav.newContext({...opc,locale:'es-CO',timezoneId:'America/Bogota'});await c.addInitScript(inicio,token);
 const p=await c.newPage();const n=cel?'cel':'pc';p.setDefaultTimeout(8000);p.on('pageerror',e=>console.log('ERR',n,e.message.slice(0,200)));
 await intenta(n+' oferta',async()=>{
  await p.goto(B+'/admin/plans');await p.waitForTimeout(3500);await p.getByTitle(/Generar oferta/).click();const d=p.getByRole('dialog',{name:'Oferta rápida'});await p.waitForTimeout(1500);
  await d.getByRole('button',{name:'USD',exact:true}).click();await p.waitForTimeout(800);const t=d.getByLabel('TRM (pesos por dólar)');const nota=()=>d.locator('[role=status]').first().innerText();
  console.log('RESP',n,'oferta',await t.inputValue(),'|',await nota(),'|',(await d.locator('li').first().innerText()).replace(/\n/g,' '));await foto(p,n+'1');
  await t.fill('3500');await p.waitForTimeout(300);console.log('RESP',n,'a mano',await nota());await d.getByRole('button',{name:/Usar la del día/}).click();await p.waitForTimeout(300);console.log('RESP',n,'vuelve',await t.inputValue());
  await t.fill('');await p.waitForTimeout(300);console.log('RESP',n,'vacia',await t.inputValue(),await d.getByRole('button',{name:/Copiar/}).isDisabled())});
 await intenta(n+' sin red',async()=>{
  await p.route('**/inventario-equipos/trm*',r=>r.fulfill({status:500,json:{error:'x'}}));await p.goto(B+'/admin/plans');await p.waitForTimeout(3000);await p.getByTitle(/Generar oferta/).click();const d=p.getByRole('dialog',{name:'Oferta rápida'});await d.getByRole('button',{name:'USD',exact:true}).click();await p.waitForTimeout(1000);
  console.log('RESP',n,'error',await d.locator('[role=status]').first().innerText(),'copiar bloqueado',await d.getByRole('button',{name:/Copiar/}).isDisabled());await foto(p,n+'2');await p.unroute('**/inventario-equipos/trm*')});
 await intenta(n+' renovar',async()=>{
  await p.goto(B+'/admin/planificador');await p.waitForTimeout(3500);await p.getByText(/Vencid[ao]s/).first().click();await p.waitForTimeout(1200);await p.getByRole('button',{name:'Renovar',exact:true}).first().click();await p.waitForTimeout(2000);
  const sel=p.locator('select',{has:p.locator('option',{hasText:/paypal/i})}).last();const op=await sel.locator('option',{hasText:/paypal/i}).first().getAttribute('value');await sel.selectOption(op);await p.waitForTimeout(1200);
  const t=p.getByLabel('TRM (pesos por dólar)');const nota=()=>p.locator('p[role=status]',{hasText:/TRM|mano|recarga/}).last().innerText();console.log('RESP',n,'renovar hoy',await t.inputValue(),await nota());
  await p.getByLabel('Fecha del pago').fill('2026-12-30');await p.waitForTimeout(1500);console.log('RESP',n,'renovar 30 dic',await p.locator('label',{hasText:'Precio en dólares'}).innerText(),await t.inputValue(),await nota());await t.scrollIntoViewIfNeeded();await foto(p,n+'3')});
 await intenta(n+' inventario',async()=>{
  await p.goto(B+'/admin/devices');await p.waitForTimeout(3000);await p.getByText('Inventario',{exact:false}).first().click().catch(()=>{});
  for(const v of [1,2]){await p.getByRole('button',{name:/Nuevo Equipo/}).click();await p.waitForTimeout(1000);const t=p.locator('div.w-full',{has:p.getByText('TRM del día',{exact:true})}).last().locator('input');await p.getByRole('button',{name:/Costos de importaci/}).click();await p.waitForTimeout(1500);console.log('RESP',n,'inventario',v,await t.inputValue());
   if(v===1){await t.scrollIntoViewIfNeeded();await foto(p,n+'4');await p.getByRole('button',{name:'Cancelar'}).last().click();await p.waitForTimeout(600)}}});
 await intenta(n+' costo',async()=>{await p.goto(B+'/admin/costo-pantalla');await p.waitForTimeout(3000);await p.getByRole('button',{name:/Nueva Recarga/}).click();await p.waitForTimeout(1500);const x=p.getByText(/La que pagaste/);await x.scrollIntoViewIfNeeded();console.log('RESP',n,'costo',await x.innerText());await foto(p,n+'5')});
 await c.close()}
await wk.close()});
await b.close();console.log('RESP FIN');setTimeout(()=>process.exit(0),3000)
