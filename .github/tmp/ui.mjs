import {chromium,webkit,devices} from 'playwright'
const B='http://localhost:4000'
const {token}=await (await fetch(B+'/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'admin@chikisdtv.com',password:'admin123'})})).json()
const intenta=async(n,f)=>{try{await f()}catch(e){console.log('RESP FALLO',n,e.message.slice(0,400))}}
const foto=async(p,n)=>console.log('FOTO',n,(await p.screenshot({type:'jpeg',quality:50})).toString('base64'))
const inicio=t=>{localStorage.setItem('token',t);localStorage.setItem('chikisdtv:asistente-voz','no');localStorage.setItem('chikisdtv:chiki','no');window.__largas=[];try{new PerformanceObserver(l=>l.getEntries().forEach(e=>window.__largas.push(Math.round(e.duration)))).observe({type:'longtask',buffered:true})}catch{}}
const b=await chromium.launch({channel:'chrome'})
const nueva=async(freno=4)=>{const c=await b.newContext({locale:'es-CO',timezoneId:'America/Tegucigalpa',viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2,userAgent:devices['Pixel 7'].userAgent});const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',p.url(),e.message));await p.addInitScript(inicio,token);const s=await c.newCDPSession(p);await s.send('Emulation.setCPUThrottlingRate',{rate:freno});return {c,p,s}}
const dedo=async(s,de,a,x=195)=>{await s.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y:de}]});for(let i=1;i<=12;i++){await s.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:de+(a-de)*i/12}]})}await s.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}



await intenta('kpis',async()=>{
const h={headers:{authorization:'Bearer '+token}};const d=await (await fetch(B+'/api/admin/dashboard-bi/suscripcion',h)).json();console.log('RESP kpis',JSON.stringify(d).slice(0,2600));
for(const [n,o] of [['cel',{...devices['Pixel 7'],defaultBrowserType:undefined}],['pc',{viewport:{width:1280,height:1000}}]]){const c=await b.newContext({...o,locale:'es-CO',timezoneId:'America/Bogota'});await c.addInitScript(inicio,token);const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',n,e.message.slice(0,200)));
const ver=async(t,k)=>{const e=p.getByRole('heading',{name:t,exact:true}).filter({visible:true}).first();await e.evaluate(x=>x.scrollIntoView({block:'start'}));await p.evaluate(()=>document.querySelector('main')?.scrollBy(0,-90));await p.waitForTimeout(900);await foto(p,n+k);console.log('RESP ancho',n,k,await p.evaluate(()=>{const m=document.querySelector('main');return m.scrollWidth-m.clientWidth}))};
await p.goto(B+'/admin/retencion?vista=indicadores');await p.waitForTimeout(5000);await ver('Los 8 indicadores de tu suscripción','ind');await ver('¿Qué parte renueva cada mes?','ren');await ver('¿Qué plan se renueva más?','pla');
await p.getByRole('button',{name:/Renewal Rate/}).first().click();await p.waitForTimeout(900);await foto(p,n+'mod');await p.goto(B+'/admin/retencion?vista=indicadores');await p.waitForTimeout(3500);
await p.getByRole('button',{name:/^Preguntar/}).first().click();await p.waitForTimeout(1500);
for(const q of ['dame los kpis','renewal rate','recovery rate','arpu','device distribution','¿qué porcentaje renueva?','renewal rate del mes pasado']){const i=p.locator('form textarea, form input').last();await i.fill(q);await i.press('Enter');await p.waitForTimeout(2600);if(/kpis/.test(q))await foto(p,n+'ch')}
console.log('RESP chat',n,(await p.locator('[role=dialog], aside').last().innerText()).replace(/\n+/g,' / ').slice(300,3600));await c.close()}
});
await b.close();console.log('RESP FIN')
