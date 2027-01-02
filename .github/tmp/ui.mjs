import {chromium,webkit,devices} from 'playwright'
const B='http://localhost:4000'
const {token}=await (await fetch(B+'/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'admin@chikisdtv.com',password:'admin123'})})).json()
const intenta=async(n,f)=>{try{await f()}catch(e){console.log('RESP FALLO',n,e.message.slice(0,400))}}
const foto=async(p,n)=>console.log('FOTO',n,(await p.screenshot({type:'jpeg',quality:50})).toString('base64'))
const inicio=t=>{localStorage.setItem('token',t);localStorage.setItem('chikisdtv:asistente-voz','no');localStorage.setItem('chikisdtv:chiki','no');window.__largas=[];try{new PerformanceObserver(l=>l.getEntries().forEach(e=>window.__largas.push(Math.round(e.duration)))).observe({type:'longtask',buffered:true})}catch{}}
const b=await chromium.launch({channel:'chrome'})
const nueva=async(freno=4)=>{const c=await b.newContext({locale:'es-CO',timezoneId:'America/Tegucigalpa',viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2,userAgent:devices['Pixel 7'].userAgent});const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',p.url(),e.message));await p.addInitScript(inicio,token);const s=await c.newCDPSession(p);await s.send('Emulation.setCPUThrottlingRate',{rate:freno});return {c,p,s}}
const dedo=async(s,de,a,x=195)=>{await s.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y:de}]});for(let i=1;i<=12;i++){await s.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:de+(a-de)*i/12}]})}await s.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}



await intenta('lin',async()=>{
const h={headers:{authorization:'Bearer '+token}};const q=async u=>(await fetch(B+'/api/admin/'+u,h)).json();
for(const l of ['todas','licencias','equipos']){const a=await q('payments/analisis?linea='+l),c=await q('dashboard-bi/ingresos-por-cliente?linea='+l),t=await q('dashboard-bi/arbol-ingresos?linea='+l);console.log('RESP lin',l,a.seleccion.ingresos,a.seleccion.ventas,c.totalIngresos,c.numClientes,t.niveles[0].ahora)}
console.log('RESP malo',(await fetch(B+'/api/admin/dashboard-bi/arbol-ingresos?linea=x',h)).status);
for(const [n,o] of [['cel',{...devices['Pixel 7'],defaultBrowserType:undefined}],['pc',{viewport:{width:1280,height:1000}}]]){const c=await b.newContext({...o,locale:'es-CO',timezoneId:'America/Bogota'});await c.addInitScript(inicio,token);const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',n,e.message.slice(0,200)));
const ancho=async k=>console.log('RESP ancho',n,k,await p.evaluate(()=>{const m=document.querySelector('main');return m.scrollWidth-m.clientWidth}));
const ver=async(t,k)=>{const e=p.getByRole('heading',{name:t,exact:true}).filter({visible:true}).first();await e.evaluate(x=>x.scrollIntoView({block:'start'}));await p.evaluate(()=>document.querySelector('main')?.scrollBy(0,-90));await p.waitForTimeout(900);await foto(p,n+k);await ancho(k)};
const linea=async(x)=>{await p.getByRole('group',{name:'Línea de negocio'}).filter({visible:true}).first().getByRole('button',{name:x,exact:true}).click();await p.waitForTimeout(1800)};
await p.goto(B+'/admin/analisis-pagos');await p.waitForTimeout(4500);await foto(p,n+'pag');await ancho('pag');await ver('¿Cuánto entra cada mes?','mes');
await linea('Equipos');await p.evaluate(()=>document.querySelector('main').scrollTo(0,0));await p.waitForTimeout(700);await foto(p,n+'peq');await linea('Todas');
await p.goto(B+'/admin/analisis-pagos?vista=medios');await p.waitForTimeout(4000);await ver('¿Licencias o equipos?','lin');await ver('¿Qué equipos venden más?','equ');
await p.goto(B+'/admin/analisis-pagos?vista=calendario');await p.waitForTimeout(4000);await p.getByRole('button',{name:'Mes anterior'}).click();await p.getByRole('button',{name:'Pagos',exact:true}).last().click();await p.waitForTimeout(1500);await ver('Calendario del mes','cal');
await p.goto(B+'/admin/analisis-clientes');await p.waitForTimeout(4500);await foto(p,n+'cli');await ancho('cli');await linea('Equipos');await foto(p,n+'cle');
await p.goto(B+'/admin/analisis-financiero?vista=cambio');await p.waitForTimeout(4500);await ver('¿Por qué cambió el ingreso?','arb');
await p.goto(B+'/admin/analisis-financiero?vista=clientes');await p.waitForTimeout(4500);await p.getByRole('button',{name:/Ver por cliente/}).click();await p.waitForTimeout(2500);await foto(p,n+'pan');
await p.goto(B+'/admin/clients/101');await p.waitForTimeout(3500);await foto(p,n+'fic');
await p.goto(B+'/admin/analisis-pagos');await p.waitForTimeout(3500);await p.getByRole('button',{name:/^Preguntar/}).first().click();await p.waitForTimeout(1500);
for(const x of ['ventas por día','¿cuánto entró por equipos en diciembre?','¿licencias o equipos?','¿por dónde me pagan los equipos?','ingresos por país']){const i=p.locator('form textarea, form input').last();await i.fill(x);await i.press('Enter');await p.waitForTimeout(2600)}
console.log('RESP chat',n,(await p.locator('[role=dialog], aside').last().innerText()).replace(/\n+/g,' / ').slice(300,2600));await c.close()}
});
await b.close();console.log('RESP FIN')
