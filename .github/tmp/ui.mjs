import {chromium,webkit,devices} from 'playwright'
const B='http://localhost:4000'
const {token}=await (await fetch(B+'/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'admin@chikisdtv.com',password:'admin123'})})).json()
const intenta=async(n,f)=>{try{await f()}catch(e){console.log('RESP FALLO',n,e.message.slice(0,400))}}
const foto=async(p,n)=>console.log('FOTO',n,(await p.screenshot({type:'jpeg',quality:50})).toString('base64'))
const inicio=t=>{localStorage.setItem('token',t);localStorage.setItem('chikisdtv:asistente-voz','no');window.__largas=[];try{new PerformanceObserver(l=>l.getEntries().forEach(e=>window.__largas.push(Math.round(e.duration)))).observe({type:'longtask',buffered:true})}catch{}}
const b=await chromium.launch({channel:'chrome'})
const nueva=async(freno=4)=>{const c=await b.newContext({locale:'es-CO',timezoneId:'America/Tegucigalpa',viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2,userAgent:devices['Pixel 7'].userAgent});const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',p.url(),e.message));await p.addInitScript(inicio,token);const s=await c.newCDPSession(p);await s.send('Emulation.setCPUThrottlingRate',{rate:freno});return {c,p,s}}
const dedo=async(s,de,a,x=195)=>{await s.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y:de}]});for(let i=1;i<=12;i++){await s.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:de+(a-de)*i/12}]})}await s.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}
await intenta('control',async()=>{const {c,p,s}=await nueva(1);await p.setContent('<meta name=viewport content="width=device-width"><body style="margin:0;overflow:hidden;height:100vh"><main style="height:100vh;overflow-y:auto"><div style="height:6000px;background:linear-gradient(red,blue)"></div></main>');await dedo(s,620,200);await p.waitForTimeout(600);console.log('RESP control',await p.evaluate(()=>document.querySelector('main').scrollTop));
await p.goto(B+'/admin/payments');await p.waitForTimeout(3000);await p.evaluate(()=>{window.__e={};for(const t of ['touchstart','touchmove','touchend','touchcancel'])document.addEventListener(t,e=>{window.__e[t]=(window.__e[t]||0)+1;window.__quien=e.target.tagName+'.'+String(e.target.className).slice(0,60)},{capture:true,passive:true})});await dedo(s,620,200);await p.waitForTimeout(600);console.log('RESP control app',JSON.stringify(await p.evaluate(()=>({e:window.__e,q:window.__quien,t:document.querySelector('main').scrollTop,h:document.querySelector('main').scrollHeight}))));await foto(p,'control');await c.close()})
const RUTAS='/admin /admin/planificador /admin/clients /admin/clients/1 /admin/analisis-clientes /admin/retencion /admin/fallas /admin/subscriptions /admin/bajas /admin/analisis-bajas /admin/payments /admin/analisis-pagos /admin/plans /admin/ventas-dispositivos /admin/analisis-dispositivos /admin/devices /admin/analisis-inventario /admin/cuentas-padre /admin/costo-pantalla /admin/analisis-costo-pantalla /admin/proyeccion-recargas /admin/analisis-financiero /admin/gastos-y-metas /admin/change-password'.split(' ')
await intenta('desliza',async()=>{const {c,p,s}=await nueva()
for(const r of RUTAS)await intenta(r,async()=>{await p.goto(B+r);await p.waitForTimeout(2600)
await p.evaluate(()=>{window.__largas.length=0})
let n=0,atasco=0,donde=new Set(),fin=false
for(;n<30&&!fin;n++){const a=await p.evaluate(()=>{const m=document.querySelector('main');return {t:m.scrollTop,max:m.scrollHeight-m.clientHeight}});if(a.t>=a.max-2){fin=true;break}
const que=await p.evaluate(()=>{let e=document.elementFromPoint(195,620);while(e&&e.tagName!=='MAIN'){const s=getComputedStyle(e);if(/auto|scroll/.test(s.overflowY)&&e.scrollHeight>e.clientHeight+1)return (e.className||e.tagName).toString().slice(0,60)+' '+e.clientHeight+'/'+e.scrollHeight;e=e.parentElement}return ''})
await dedo(s,620,200);await p.waitForTimeout(350)
const d=await p.evaluate(()=>document.querySelector('main').scrollTop);if(d-a.t<20){atasco++;if(que)donde.add(que)}}
const x=await p.evaluate(()=>({l:window.__largas.reduce((a,b)=>a+b,0),m:Math.max(0,...window.__largas),d:document.documentElement.scrollWidth-innerWidth}))
console.log('RESP desliza',r,'gestos',n,'atascos',atasco,fin?'':'NO-LLEGA','bloqueo-max',x.m,'ms suma',x.l,'desborde',x.d,[...donde].join(' || '))})
await c.close()})
const CLI='101'
const comprobante=async(p,n)=>{await p.goto(B+'/admin/clients/'+CLI);await p.waitForTimeout(3500);await foto(p,n+'-ficha');await p.getByRole('button',{name:/Enviar comprobante/}).first().click({timeout:20000});await p.waitForSelector('[role=dialog]');await p.waitForTimeout(800)
const t=p.getByRole('dialog').getByRole('button',{name:'Comprobante',exact:true});if(await t.count())await t.click()
await p.waitForTimeout(300)}
await intenta('recibo chrome',async()=>{const {c,p}=await nueva();let bytes=0,n=0;p.on('response',r=>{if(/gstatic|googleapis/.test(r.url())){n++;r.body().then(x=>bytes+=x.length).catch(()=>{})}})
await p.addInitScript(()=>{const o=HTMLCanvasElement.prototype.toBlob;window.__img=[];HTMLCanvasElement.prototype.toBlob=function(f,...a){return o.call(this,x=>{window.__img.push([Math.round(performance.now()),x?.size]);f(x)},...a)}})
await comprobante(p,'cr');await p.evaluate(()=>{window.__largas.length=0;window.__t=performance.now()});const antes=n
await p.getByRole('button',{name:'Medio de pago'}).click();await p.waitForTimeout(9000)
console.log('RESP recibo chrome',JSON.stringify(await p.evaluate(()=>({imagenes:window.__img.map(([t,z])=>[Math.round(t-window.__t),z]),bloqueos:window.__largas}))),'letras pedidas',n-antes,'de',n,'KB',Math.round(bytes/1024));await foto(p,'recibo-cr');await c.close()})
await b.close()
const w=await webkit.launch()
for(const modo of ['bien','colgado'])await intenta('recibo webkit '+modo,async()=>{const c=await w.newContext({...devices['iPhone 14'],locale:'es-CO',timezoneId:'America/Tegucigalpa'});const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',p.url(),e.message));await p.addInitScript(inicio,token)
await p.addInitScript(m=>{window.__comp=[];Object.defineProperty(navigator,'canShare',{value:()=>true,configurable:true});Object.defineProperty(navigator,'share',{value:d=>{window.__comp.push([Math.round(performance.now()),d.files?.[0]?.size]);return m==='colgado'?new Promise(()=>{}):Promise.resolve()},configurable:true});window.__peor=0;let u=performance.now();setInterval(()=>{const a=performance.now();window.__peor=Math.max(window.__peor,a-u-20);u=a},20)},modo)
await comprobante(p,'wk');await p.evaluate(()=>{window.__peor=0;window.__t=performance.now()})
const wa=p.getByRole('dialog').getByRole('button',{name:/WhatsApp|Enviar/}).last()
await wa.click({timeout:20000});await p.waitForTimeout(9000)
const e=await p.evaluate(()=>({compartio:window.__comp.map(([t,z])=>[Math.round(t-window.__t),z]),peor:Math.round(window.__peor)}));console.log('RESP recibo webkit',modo,JSON.stringify(e),'boton apagado',await wa.isDisabled())
await foto(p,'recibo-wk-'+modo);await c.close()})
await w.close();console.log('RESP FIN')
