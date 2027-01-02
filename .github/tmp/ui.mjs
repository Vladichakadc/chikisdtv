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
  await p.goto(B+'/admin/retencion?vista=clientes');await p.waitForTimeout(4500);
  const pan=()=>p.locator('section',{has:p.getByRole('heading',{name:'Cliente por cliente'})});
  const lee=async(t)=>console.log('RESP',n,t,JSON.stringify(await pan().locator('dl').first().innerText()),JSON.stringify(await pan().locator('p').nth(1).innerText()),'ancho',await ancho());
  await lee('idos');await pan().scrollIntoViewIfNeeded();await p.evaluate(()=>[...document.querySelectorAll('h2')].find(h=>h.textContent==='Cliente por cliente').scrollIntoView());await p.waitForTimeout(400);await foto(p,n+'a');
  for(const v of ['Por tiempo','Por plan','Por país']){await p.getByRole('button',{name:v,exact:true}).click();await p.waitForTimeout(500);await lee(v);await foto(p,n+'b'+v.slice(4,6))}
  await p.getByRole('button',{name:'Por mes',exact:true}).click();
  const ms=pan().getByRole('button',{name:/^(Se fueron|Siguen|Todos los clientes|2 seleccionados)$/}).first();
  await ms.click();const pn=p.getByRole('group',{name:'Todos los clientes'});await pn.locator('label').nth(1).click();await p.keyboard.press('Escape');await p.waitForTimeout(600);await lee('todos');await foto(p,n+'c');
  await ms.click();await pn.locator('label').nth(0).click();await p.keyboard.press('Escape');await p.waitForTimeout(600);await lee('siguen');await foto(p,n+'d');
  await pan().getByRole('searchbox').fill('prueba');await p.waitForTimeout(500);await lee('busca');
  await pan().getByRole('searchbox').fill('zzzz');await p.waitForTimeout(500);console.log('RESP',n,'vacia',(await pan().innerText()).slice(-60));
  await p.goto(B+'/admin/devices');await p.waitForTimeout(3000);await p.evaluate(()=>[...document.querySelectorAll('button')].filter(b=>/cliente/i.test(b.textContent)).forEach(b=>console.log(b.textContent)));const tb=p.locator('main button',{hasText:/por cliente/i}).first();if(await tb.count()){await tb.click({timeout:4000}).catch(e=>console.log('RESP no pude',e.message.slice(0,200)));await p.waitForTimeout(500);console.log('RESP',n,'pestaña clientes',await estado());await foto(p,n+'e')}
  await p.goto(B+(cel?'/admin/analisis-dispositivos':'/admin/ventas-dispositivos'));await p.waitForTimeout(3500);await p.getByRole('group',{name:'Filtros'}).scrollIntoViewIfNeeded();await foto(p,n+'f');
 await c.close()}
await wk.close()});
await b.close();console.log('RESP FIN')
