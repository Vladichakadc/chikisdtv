import {chromium,webkit,devices} from 'playwright'
const B='http://localhost:4000'
const {token}=await (await fetch(B+'/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'admin@chikisdtv.com',password:'admin123'})})).json()
const intenta=async(n,f)=>{try{await f()}catch(e){console.log('RESP FALLO',n,e.message.slice(0,400))}}
const foto=async(p,n)=>console.log('FOTO',n,(await p.screenshot({type:'jpeg',quality:50})).toString('base64'))
const inicio=t=>{localStorage.setItem('token',t);localStorage.setItem('chikisdtv:asistente-voz','no');localStorage.setItem('chikisdtv:chiki','no');window.__largas=[];try{new PerformanceObserver(l=>l.getEntries().forEach(e=>window.__largas.push(Math.round(e.duration)))).observe({type:'longtask',buffered:true})}catch{}}
const b=await chromium.launch({channel:'chrome'})
const nueva=async(freno=4)=>{const c=await b.newContext({locale:'es-CO',timezoneId:'America/Tegucigalpa',viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2,userAgent:devices['Pixel 7'].userAgent});const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',p.url(),e.message));await p.addInitScript(inicio,token);const s=await c.newCDPSession(p);await s.send('Emulation.setCPUThrottlingRate',{rate:freno});return {c,p,s}}
const dedo=async(s,de,a,x=195)=>{await s.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y:de}]});for(let i=1;i<=12;i++){await s.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:de+(a-de)*i/12}]})}await s.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}



await intenta('gra',async()=>{
const mesActual=new Date().toISOString().slice(0,7);
const metas=Array.from({length:8},(_,k)=>{const d=new Date();d.setDate(1);d.setMonth(d.getMonth()-k);return d.toISOString().slice(0,7)});
const wk=await webkit.launch();
for(const [cel,nav,opc] of [[true,wk,{...devices['iPhone 13'],defaultBrowserType:undefined}],[false,b,{viewport:{width:1360,height:900},acceptDownloads:true}]]){
 const c=await nav.newContext({...opc,locale:'es-CO',timezoneId:'America/Bogota'});await c.addInitScript(inicio,token);
 await c.addInitScript(()=>{if(/iPhone/.test(navigator.userAgent)){Object.defineProperty(navigator,'canShare',{value:()=>true});Object.defineProperty(navigator,'share',{value:async(d)=>{window.__comparte=d.files?.[0]?.name+' '+d.files?.[0]?.size}})}});
 const p=await c.newPage();const n=cel?'cel':'pc';p.setDefaultTimeout(8000);p.on('pageerror',e=>console.log('ERR',n,e.message.slice(0,200)));
 await p.route('**/api/admin/plan-financiero',async r=>{const x=await r.fetch();const d=await x.json();d.metasIngresos=Object.fromEntries(metas.map((m,i)=>[m,[250000,450000,900000][i%3]]));await r.fulfill({response:x,json:d})});
 const ver=async(u,t=2500)=>{await p.goto(B+u);await p.waitForTimeout(t)};
 const panel=(t)=>p.locator('section',{has:p.getByRole('heading',{name:t,exact:true})}).last();
 const chips=async()=>JSON.stringify(await p.locator('[aria-label="Filtros elegidos"] li').allInnerTexts());
 const toca=async(l)=>{await l.scrollIntoViewIfNeeded();if(cel)await l.tap({force:true});else await l.click({force:true});await p.waitForTimeout(700)};
 const ancho=async()=>p.evaluate(()=>{const m=document.querySelector('main');return m.scrollWidth-m.clientWidth});
 await intenta(n+' disp',async()=>{
  await ver('/admin/analisis-dispositivos?vista=equipos');const pa=panel('Equipos vendidos por dispositivo');await pa.scrollIntoViewIfNeeded();await p.waitForTimeout(300);await foto(p,n+'1');
  const barra=pa.locator('.recharts-bar-rectangle').first();await toca(barra);console.log('RESP',n,'disp 1 toque',await chips());if(cel){await toca(barra);console.log('RESP',n,'disp 2 toque',await chips())}
  await p.evaluate(()=>document.querySelector('main').scrollTo(0,0));await p.waitForTimeout(300);
  await p.getByRole('button',{name:'Guardar como vista'}).click();await p.getByLabel('Nombre de la vista').fill('Fire que deben');await p.getByRole('button',{name:'Guardar',exact:true}).click();await p.waitForTimeout(500);await foto(p,n+'2');
  await p.reload();await p.waitForTimeout(2500);const v=p.getByRole('button',{name:'Fire que deben',exact:true});console.log('RESP',n,'al abrir',await chips());await v.click();await p.waitForTimeout(400);console.log('RESP',n,'vista aplicada',await chips(),await v.getAttribute('aria-pressed'));
  await p.locator('[aria-label="Filtros elegidos"] button').first().click();await p.waitForTimeout(300);console.log('RESP',n,'chip quitado',await chips(),'ancho',await ancho())});
 await intenta(n+' ventas mes',async()=>{await ver('/admin/analisis-dispositivos?vista=ventas');const pa=panel('Equipos vendidos por mes');await pa.scrollIntoViewIfNeeded();await p.waitForTimeout(300);await foto(p,n+'3')});
 await intenta(n+' fin',async()=>{
  await ver('/admin/analisis-financiero',3500);const pa=panel('¿Cuánto queda cada mes?');await pa.scrollIntoViewIfNeeded();await p.waitForTimeout(300);await foto(p,n+'4');
  await pa.getByRole('button',{name:'Ingresos',exact:true}).click();await p.waitForTimeout(500);const pi=panel('¿Cuánto entra cada mes?');await pi.scrollIntoViewIfNeeded();await p.waitForTimeout(300);await foto(p,n+'5');
  console.log('RESP',n,'metas',await pi.locator('[aria-label="Meta de cada mes"]').innerText());
  await pi.getByRole('button',{name:/Ampliar/}).click();await p.waitForTimeout(3500);const d=p.getByRole('dialog');console.log('RESP',n,'boton',await d.getByRole('button').first().innerText());await foto(p,n+'6');
  if(cel){await d.getByRole('button',{name:'Compartir imagen'}).tap();await p.waitForTimeout(600);console.log('RESP',n,'comparte',await p.evaluate(()=>window.__comparte))}
  else{const [dl]=await Promise.all([p.waitForEvent('download'),d.getByRole('button',{name:'Descargar imagen'}).click()]);console.log('RESP',n,'baja',dl.suggestedFilename());const {readFileSync}=await import('fs');const buf=readFileSync(await dl.path());console.log('RESP',n,'peso',buf.length);const q=await c.newPage();await q.setContent('<img style="width:1200px" src="data:image/png;base64,'+buf.toString('base64')+'">');await q.waitForTimeout(500);await foto(q,n+'7');await q.close()}
  await d.getByRole('button',{name:'Cerrar'}).click();await p.waitForTimeout(400);console.log('RESP',n,'cerrada',await p.getByRole('dialog').count())});
 await intenta(n+' bajas',async()=>{await ver('/admin/analisis-bajas?vista=tiempo',3000);await panel('Ingreso mensual perdido por mes').scrollIntoViewIfNeeded();await p.waitForTimeout(300);await foto(p,n+'8');await ver('/admin/analisis-bajas',3000);const pa=panel('¿Por qué se van?');const bar=pa.locator('.recharts-bar-rectangle').first();await toca(bar);if(cel)await toca(bar);await p.waitForTimeout(1200);console.log('RESP',n,'bajas',await chips())});
 await intenta(n+' costo',async()=>{await ver('/admin/analisis-costo-pantalla',3000);const pa=panel('¿Cuánto cuesta una pantalla cada mes?');await pa.scrollIntoViewIfNeeded();await p.waitForTimeout(300);await foto(p,n+'9')});
 await intenta(n+' ret',async()=>{await ver('/admin/retencion',3500);const pa=panel('¿En qué mes se van?');await pa.scrollIntoViewIfNeeded();await p.waitForTimeout(300);await foto(p,n+'10');await ver('/admin/retencion?vista=grupos',3000);const pt=panel('¿Con qué plan entran?');await toca(pt.locator('li button').first());await p.waitForTimeout(1200);console.log('RESP',n,'torta',await chips())});
 await intenta(n+' pagos',async()=>{await ver('/admin/analisis-pagos',3500);const pa=panel('¿Cuánto entra cada mes?');await pa.scrollIntoViewIfNeeded();const bar=pa.locator('.recharts-bar-rectangle').nth(3);await toca(bar);if(cel)await toca(bar);await p.waitForTimeout(1500);console.log('RESP',n,'pagos',await chips());await p.evaluate(()=>document.querySelector('main').scrollTo(0,0));await p.waitForTimeout(300);await foto(p,n+'11')});
 await intenta(n+' noc',async()=>{await ver('/admin/fallas',3500);await p.getByRole('button',{name:/Ampliar la gráfica: Disponibilidad/}).click();await p.waitForTimeout(2500);await foto(p,n+'12')});
 await intenta(n+' planes',async()=>{await ver('/admin/plans',3500);await p.getByRole('button',{name:/Ampliar la gráfica: Ingresos por plan/}).click();await p.waitForTimeout(2500);await foto(p,n+'13')});
 await intenta(n+' dash',async()=>{await ver('/admin?vista=resultados',4500);const g=p.getByRole('button',{name:/Ampliar la gráfica: Ventas|Ampliar la gráfica: .*· 20/}).first();await g.scrollIntoViewIfNeeded();await p.waitForTimeout(300);console.log('RESP',n,'dash',await p.getByRole('button',{name:/Ampliar la gráfica/}).count());await foto(p,n+'14')});
 await c.close()}
await wk.close()});
await b.close();console.log('RESP FIN');setTimeout(()=>process.exit(0),3000)
