import {chromium,webkit,devices} from 'playwright'
const B='http://localhost:4000'
const {token}=await (await fetch(B+'/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'admin@chikisdtv.com',password:'admin123'})})).json()
const intenta=async(n,f)=>{try{await f()}catch(e){console.log('RESP FALLO',n,e.message.slice(0,400))}}
const foto=async(p,n)=>console.log('FOTO',n,(await p.screenshot({type:'jpeg',quality:50})).toString('base64'))
const inicio=t=>{localStorage.setItem('token',t);localStorage.setItem('chikisdtv:asistente-voz','no');localStorage.setItem('chikisdtv:chiki','no');window.__largas=[];try{new PerformanceObserver(l=>l.getEntries().forEach(e=>window.__largas.push(Math.round(e.duration)))).observe({type:'longtask',buffered:true})}catch{}}
const b=await chromium.launch({channel:'chrome'})
const nueva=async(freno=4)=>{const c=await b.newContext({locale:'es-CO',timezoneId:'America/Tegucigalpa',viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2,userAgent:devices['Pixel 7'].userAgent});const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',p.url(),e.message));await p.addInitScript(inicio,token);const s=await c.newCDPSession(p);await s.send('Emulation.setCPUThrottlingRate',{rate:freno});return {c,p,s}}
const dedo=async(s,de,a,x=195)=>{await s.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y:de}]});for(let i=1;i<=12;i++){await s.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:de+(a-de)*i/12}]})}await s.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}



await intenta('nuevos',async()=>{
const h={headers:{authorization:'Bearer '+token,'content-type':'application/json'}},mes=new Date().toLocaleDateString('en-CA').slice(0,7);
const m=await fetch(B+'/api/admin/metas/'+mes,{method:'PUT',...h,body:JSON.stringify({ingresos:3000000,activaciones:5,renovaciones:40,recuperados:3})});console.log('RESP meta',m.status,JSON.stringify(await m.json()));
const q=async u=>(await fetch(B+'/api/admin/'+u,h)).json();
const f=await q('dashboard-bi/factores-baja'),r=await q('dashboard-bi/retencion');console.log('RESP factores',f.clientes,f.seFueron,r.ultimos12?.seVan?.valor,JSON.stringify(f.factores.map(x=>[x.clave,x.grupos.length])),JSON.stringify(f.embudo));
const a=await q('dashboard-bi/arbol-ingresos'),g=await q('dashboard-bi/finanzas');console.log('RESP arbol',a.niveles[0].ahora,g.serie.slice(-12).reduce((s,x)=>s+x.ingresos,0),a.niveles[0].antes,g.serie.slice(-24,-12).reduce((s,x)=>s+x.ingresos,0));
const pf=await q('plan-financiero');console.log('RESP plan',JSON.stringify(pf.meta),pf.actual.renovaciones,pf.actual.recuperados);
for(const [n,o] of [['cel',{...devices['Pixel 7'],defaultBrowserType:undefined}],['pc',{viewport:{width:1280,height:1000}}]]){const c=await b.newContext({...o,locale:'es-CO',timezoneId:'America/Bogota'});const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',e.message.slice(0,300)));await p.addInitScript(inicio,token);
const ver=async(t,k)=>{const e=p.getByRole('heading',{name:t,exact:true}).filter({visible:true}).first();await e.evaluate(x=>x.scrollIntoView({block:'start'}));await p.evaluate(()=>document.querySelector('main')?.scrollBy(0,-70));await p.waitForTimeout(600);await foto(p,n+k);console.log('RESP',n,k,await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth))};
await p.goto(B+'/admin/retencion?vista=factores');await p.waitForTimeout(4000);await ver('¿Quiénes se van más?','fac');await ver('¿En qué renovación se pierden?','emb');
await p.goto(B+'/admin/analisis-financiero?vista=cambio');await p.waitForTimeout(4000);await ver('¿Por qué cambió el ingreso?','arb');
const fila=p.getByRole('button',{name:/^Abrir .+\$/}).first();console.log('RESP abre',await fila.getAttribute('aria-label'));await fila.click();await p.waitForTimeout(1500);await foto(p,n+'ar2');
await p.getByRole('button',{name:/^Abrir .+\$/}).first().click();await p.waitForTimeout(1500);console.log('RESP ruta',(await p.getByLabel('Recorrido').innerText()).replace(/\n/g,' > '));await p.getByRole('button',{name:'Todo el ingreso'}).click();await p.waitForTimeout(1200);console.log('RESP vuelve',(await p.getByLabel('Recorrido').innerText()).replace(/\n/g,' > '));
await p.getByRole('button',{name:'Este mes',exact:true}).click();await p.waitForTimeout(1200);console.log('RESP mes',await p.locator('.dash-num.text-\\[24px\\]').filter({visible:true}).first().innerText());
await p.goto(B+'/admin/gastos-y-metas');await p.waitForTimeout(3500);const mt=p.getByRole('heading',{name:/^Meta de/}).first();await mt.evaluate(x=>x.scrollIntoView({block:'start'}));await p.evaluate(()=>document.querySelector('main')?.scrollBy(0,-70));await p.waitForTimeout(500);await foto(p,n+'met');await p.getByRole('button',{name:'Cambiar'}).first().click();await p.waitForTimeout(500);await foto(p,n+'me2');await c.close()}
});
await b.close();console.log('RESP FIN')
