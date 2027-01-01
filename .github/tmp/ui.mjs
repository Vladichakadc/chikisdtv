import {chromium,webkit,devices} from 'playwright'
const B='http://localhost:4000'
const {token}=await (await fetch(B+'/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'admin@chikisdtv.com',password:'admin123'})})).json()
const intenta=async(n,f)=>{try{await f()}catch(e){console.log('RESP FALLO',n,e.message.slice(0,400))}}
const foto=async(p,n)=>console.log('FOTO',n,(await p.screenshot({type:'jpeg',quality:50})).toString('base64'))
const inicio=t=>{localStorage.setItem('token',t);localStorage.setItem('chikisdtv:asistente-voz','no');localStorage.setItem('chikisdtv:chiki','no');window.__largas=[];try{new PerformanceObserver(l=>l.getEntries().forEach(e=>window.__largas.push(Math.round(e.duration)))).observe({type:'longtask',buffered:true})}catch{}}
const b=await chromium.launch({channel:'chrome'})
const nueva=async(freno=4)=>{const c=await b.newContext({locale:'es-CO',timezoneId:'America/Tegucigalpa',viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2,userAgent:devices['Pixel 7'].userAgent});const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',p.url(),e.message));await p.addInitScript(inicio,token);const s=await c.newCDPSession(p);await s.send('Emulation.setCPUThrottlingRate',{rate:freno});return {c,p,s}}
const dedo=async(s,de,a,x=195)=>{await s.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y:de}]});for(let i=1;i<=12;i++){await s.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:de+(a-de)*i/12}]})}await s.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}



await intenta('graf',async()=>{
const h={headers:{authorization:'Bearer '+token}};const q=async u=>(await fetch(B+'/api/admin/dashboard-bi/'+u,h)).json();
const mv=await q('movimiento-clientes');console.log('RESP mov',mv.siguenHoy,JSON.stringify(mv.meses.slice(-3)));const ca=await q('calendario');console.log('RESP cal',ca.dias.reduce((s,d)=>s+d.vencen.length,0),ca.dias.reduce((s,d)=>s+d.ingresos,0));
const ab=await q('arbol-casos?de=bajas');console.log('RESP arb',ab.total,JSON.stringify(ab.dimensiones.map(x=>[x.clave,x.grupos.length,x.grupos.reduce((s,g)=>s+g.casos,0)+(x.resto?.casos||0)])));console.log('RESP camb',JSON.stringify((await q('suscripcion')).renovacion.cambios));
for(const u of ['arbol-casos?de=x','calendario?mes=2027-13'])console.log('RESP malo',(await fetch(B+'/api/admin/dashboard-bi/'+u,h)).status);
for(const [n,o] of [['cel',{...devices['Pixel 7'],defaultBrowserType:undefined}],['pc',{viewport:{width:1280,height:1000}}]]){const c=await b.newContext({...o,locale:'es-CO',timezoneId:'America/Bogota'});await c.addInitScript(inicio,token);const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',n,e.message.slice(0,200)));
const ver=async(t,k)=>{const e=p.getByRole('heading',{name:t,exact:true}).filter({visible:true}).first();await e.evaluate(x=>x.scrollIntoView({block:'start'}));await p.evaluate(()=>document.querySelector('main')?.scrollBy(0,-90));await p.waitForTimeout(900);await foto(p,n+k);console.log('RESP ancho',n,k,await p.evaluate(()=>{const m=document.querySelector('main');return m.scrollWidth-m.clientWidth}))};
await p.goto(B+'/admin/analisis-pagos?vista=calendario');await p.waitForTimeout(4500);await ver('Calendario del mes','cal');await p.getByRole('button',{name:'Mes anterior'}).click();await p.getByRole('button',{name:'Pagos',exact:true}).last().click();await p.waitForTimeout(1500);await ver('Calendario del mes','ca2');
await p.goto(B+'/admin/retencion');await p.waitForTimeout(4500);await p.getByRole('button',{name:'12 meses',exact:true}).last().click();await p.waitForTimeout(600);await ver('¿Cómo cambió el número de clientes?','cas');
await p.goto(B+'/admin/analisis-financiero?vista=inversionistas');await p.waitForTimeout(4500);await ver('¿Qué movió la ganancia?','pue').catch(e=>console.log('RESP sinpuente'));await p.goto(B+'/admin/retencion?vista=indicadores');await p.waitForTimeout(4500);await ver('¿Qué parte renueva cada mes?','ren');await ver('¿A qué plan se pasan al renovar?','cam');
await p.goto(B+'/admin/analisis-bajas?vista=arbol');await p.waitForTimeout(4500);await ver('¿De dónde salen las bajas?','arb');await p.getByRole('button',{name:/^Abrir .+, \d+ baja/}).first().click();await p.waitForTimeout(1500);console.log('RESP ruta',(await p.getByLabel('Recorrido').innerText()).replace(/\n/g,' > '));await ver('¿De dónde salen las bajas?','ar2');
await p.goto(B+'/admin/fallas?vista=arbol');await p.waitForTimeout(4500);await ver('¿De dónde salen las fallas?','arf');
await p.getByRole('button',{name:/^Preguntar/}).first().click();await p.waitForTimeout(1500);
for(const x of ['¿qué días vencen más planes?','¿con cuántos clientes empecé el mes?','¿de dónde salen las bajas?','fallas por equipo y causa','¿a qué plan se pasan?','¿cuántos pasaron de mensual a anual?']){const i=p.locator('form textarea, form input').last();await i.fill(x);await i.press('Enter');await p.waitForTimeout(2600)}
console.log('RESP chat',n,(await p.locator('[role=dialog], aside').last().innerText()).replace(/\n+/g,' / ').slice(300,2900));await c.close()}
});
await b.close();console.log('RESP FIN')
