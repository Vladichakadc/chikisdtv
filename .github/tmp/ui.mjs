import {chromium,webkit,devices} from 'playwright'
const B='http://localhost:4000'
const {token}=await (await fetch(B+'/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'admin@chikisdtv.com',password:'admin123'})})).json()
const intenta=async(n,f)=>{try{await f()}catch(e){console.log('RESP FALLO',n,e.message.slice(0,400))}}
const foto=async(p,n)=>console.log('FOTO',n,(await p.screenshot({type:'jpeg',quality:50})).toString('base64'))
const inicio=t=>{localStorage.setItem('token',t);localStorage.setItem('chikisdtv:asistente-voz','no');localStorage.setItem('chikisdtv:chiki','no');window.__largas=[];try{new PerformanceObserver(l=>l.getEntries().forEach(e=>window.__largas.push(Math.round(e.duration)))).observe({type:'longtask',buffered:true})}catch{}}
const b=await chromium.launch({channel:'chrome'})
const nueva=async(freno=4)=>{const c=await b.newContext({locale:'es-CO',timezoneId:'America/Tegucigalpa',viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2,userAgent:devices['Pixel 7'].userAgent});const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',p.url(),e.message));await p.addInitScript(inicio,token);const s=await c.newCDPSession(p);await s.send('Emulation.setCPUThrottlingRate',{rate:freno});return {c,p,s}}
const dedo=async(s,de,a,x=195)=>{await s.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y:de}]});for(let i=1;i<=12;i++){await s.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:de+(a-de)*i/12}]})}await s.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}



await intenta('equ',async()=>{
const wk=await webkit.launch();
for(const [cel,nav,opc] of [[true,wk,{...devices['iPhone 13'],defaultBrowserType:undefined}],[false,b,{viewport:{width:1360,height:900}}]]){
 const c=await nav.newContext({...opc,locale:'es-CO',timezoneId:'America/Bogota'});await c.addInitScript(inicio,token);const p=await c.newPage();const n=cel?'cel':'pc';
 p.on('pageerror',e=>console.log('ERR',n,p.url(),e.message.slice(0,200)));
 const abrirF=async()=>{if(cel){const x=p.getByRole('button',{name:/^Filtros/});if(await x.getAttribute('aria-expanded')==='false')await x.click()}};
 const ops=async(l)=>{const caja=p.getByRole('group',{name:'Filtros'});const bt=caja.locator('label',{hasText:new RegExp('^'+l+'$')}).locator('xpath=following-sibling::button');await bt.click();await p.waitForTimeout(300);const panel=p.getByRole('group',{name:l,exact:true}).last();const t=await panel.locator('label').allInnerTexts();const r=await panel.boundingBox();return{t,panel,ok:r.y>=0&&r.y+r.height<=(cel?664:900)}};
 const estado=()=>p.getByRole('group',{name:'Filtros'}).getByRole('status').innerText();
 const ancho=()=>p.evaluate(()=>{const m=document.querySelector('main');return m.scrollWidth-m.clientWidth});
 for(const [ruta,nombre,etqs] of [['/admin/ventas-dispositivos','ventas',['Equipo','Año','Mes','Medio de pago','Cobro','Garantía','Estado']],['/admin/devices','inv',['Estado','Referencia','Proveedor','Mes de compra']],['/admin/analisis-dispositivos','ad',['Dispositivo','Cobro','Garantía','Estado']]]){
  await p.goto(B+ruta);await p.waitForTimeout(3500);console.log('RESP',n,nombre,'ini',await estado(),'ancho',await ancho());
  await abrirF();
  for(const l of etqs){const o=await ops(l);console.log('RESP',n,nombre,l,JSON.stringify(o.t),o.ok?'cabe':'NO CABE');await p.keyboard.press('Escape')}
  await p.getByRole('group',{name:'Filtros'}).scrollIntoViewIfNeeded();await foto(p,n+nombre+'1');
  const l=nombre==='ventas'||nombre==='ad'?'Cobro':'Proveedor';const o=await ops(l);await foto(p,n+nombre+'2');await o.panel.locator('label').last().click();await p.keyboard.press('Escape');await p.waitForTimeout(400);
  console.log('RESP',n,nombre,'filtrado',await estado());
  if(nombre!=='ad'){const q=p.getByRole('searchbox').first();await q.fill('zzzz');await p.waitForTimeout(400);console.log('RESP',n,nombre,'nada',await estado());await foto(p,n+nombre+'3');await p.getByRole('button',{name:'Limpiar filtros'}).first().click();await q.fill('gil3 laura');await p.waitForTimeout(400);console.log('RESP',n,nombre,'busca',await estado());await p.getByRole('button',{name:'Limpiar filtros'}).first().click();await p.waitForTimeout(300);console.log('RESP',n,nombre,'limpio',await estado())}
  if(nombre==='ventas'){await p.getByRole('button',{name:/^Sin costo/}).click();await p.waitForTimeout(300);console.log('RESP',n,'sincosto',await p.getByRole('button',{name:/^Sin costo/}).innerText(),await estado())}
  if(nombre==='inv'){const t=p.getByRole('button',{name:/cliente/i}).first();if(await t.count()){await t.click();await p.waitForTimeout(400);console.log('RESP',n,'clientes',await estado())}}
 }await c.close()}
await wk.close()});
await b.close();console.log('RESP FIN')
