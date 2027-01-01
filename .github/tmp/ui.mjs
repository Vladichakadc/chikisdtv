import {chromium,webkit,devices} from 'playwright'
const B='http://localhost:4000'
const {token}=await (await fetch(B+'/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'admin@chikisdtv.com',password:'admin123'})})).json()
const intenta=async(n,f)=>{try{await f()}catch(e){console.log('RESP FALLO',n,e.message.slice(0,400))}}
const foto=async(p,n)=>console.log('FOTO',n,(await p.screenshot({type:'jpeg',quality:50})).toString('base64'))
const inicio=t=>{localStorage.setItem('token',t);localStorage.setItem('chikisdtv:asistente-voz','no');localStorage.setItem('chikisdtv:chiki','no');window.__largas=[];try{new PerformanceObserver(l=>l.getEntries().forEach(e=>window.__largas.push(Math.round(e.duration)))).observe({type:'longtask',buffered:true})}catch{}}
const b=await chromium.launch({channel:'chrome'})
const nueva=async(freno=4)=>{const c=await b.newContext({locale:'es-CO',timezoneId:'America/Tegucigalpa',viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2,userAgent:devices['Pixel 7'].userAgent});const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',p.url(),e.message));await p.addInitScript(inicio,token);const s=await c.newCDPSession(p);await s.send('Emulation.setCPUThrottlingRate',{rate:freno});return {c,p,s}}
const dedo=async(s,de,a,x=195)=>{await s.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y:de}]});for(let i=1;i<=12;i++){await s.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:de+(a-de)*i/12}]})}await s.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}



await intenta('totales',async()=>{
const V={'analisis-pagos':['resumen','medios','clientes','meses'],'analisis-financiero':['resumen','inversionistas','ingresos','costos','clientes'],'analisis-bajas':['resumen','motivos','tiempo'],'analisis-clientes':['resumen','pagos','ubicacion'],'analisis-dispositivos':['resumen','equipos','ventas'],'analisis-inventario':['resumen','referencias','compras'],'analisis-retencion':['resumen','grupos','clientes','meses']};
const A={'analisis-pagos':{periodo:'personalizado',anios:['2026']},'analisis-financiero':{anios:['2026']},'analisis-bajas':{periodo:'historico',anios:['2026']},'analisis-dispositivos':{anios:['2026']},'analisis-clientes':null,'analisis-inventario':null,'analisis-retencion':{anios:['2026']}};
for(const [n,o] of [['cel',{...devices['Pixel 7'],defaultBrowserType:undefined}],['pc',{viewport:{width:1280,height:1000}}]])for(const filtro of (n==='pc'?[false,true]:[false])){const c=await b.newContext({...o,locale:'es-CO',timezoneId:'America/Bogota'});const p=await c.newPage();let pag='';p.on('pageerror',e=>console.log('ERR',pag,e.message.slice(0,300)));await p.addInitScript(inicio,token);
if(filtro)await p.addInitScript(a=>{for(const [k,v] of Object.entries(a))if(v)localStorage.setItem('chikisdtv:filtros:'+k,JSON.stringify(v))},A);
for(const [pg,vs] of Object.entries(V)){if(filtro&&!A[pg])continue;for(const v of vs){pag=pg+' '+v;await p.goto(B+'/admin/'+pg+'?vista='+v);await p.waitForTimeout(3300);
const r=await p.evaluate(()=>[...document.querySelectorAll('section')].filter(s=>s.offsetParent&&s.querySelector(':scope > header h2')).map(s=>{const d=s.querySelector(':scope > header + dl');return s.querySelector('h2').innerText.slice(0,34)+' => '+(d?[...d.children].map(x=>x.innerText.replace(/\n/g,' ')).join(' | '):'-')}));
console.log('RESP',n+(filtro?'26':''),pag,await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),JSON.stringify(r));
if(n==='cel'&&['resumen','ingresos','pagos','referencias','tiempo'].includes(v)){const t=p.locator('section > header + dl').filter({visible:true}).first();if(await t.count()){await t.evaluate(e=>e.closest('section').scrollIntoView({block:'start'}));await p.waitForTimeout(400);await foto(p,pg.slice(9,13)+v.slice(0,3))}}}}await c.close()}
const h={headers:{authorization:'Bearer '+token}},q=async u=>(await fetch(B+'/api/admin/'+u,h)).json(),f=x=>encodeURIComponent(JSON.stringify(x));
const a=await q('payments/analisis'),a6=await q('payments/analisis?periodo=personalizado&anios=2026');console.log('RESP API pagos',a.seleccion.ingresos,a.seleccion.ventas,'26:',a6.seleccion.ingresos,a6.serie.reduce((s,m)=>s+m.ingresos,0));
const g=await q('dashboard-bi/finanzas'),g6=await q('dashboard-bi/finanzas?filtros='+f({anios:['2026']}));console.log('RESP API fin',JSON.stringify(g.totales),'26:',JSON.stringify(g6.totales),g6.serie.reduce((s,m)=>s+m.ganancia,0));
const j=await q('bajas/analisis');console.log('RESP API bajas',JSON.stringify(j.porPeriodo.ultimos12.resumen));
const e=await q('payments/ventas-equipos');console.log('RESP API equipos',e.length,e.reduce((s,x)=>s+(+x.precioVenta||0),0),'26:',e.filter(x=>String(x.fecha).startsWith('2026')).reduce((s,x)=>s+(+x.precioVenta||0),0));
const iv=await q('inventario-equipos');console.log('RESP API inv',iv.reduce((s,x)=>s+(+x.costoTotalCOP||0),0));
});
await b.close();console.log('RESP FIN')
