import {chromium,webkit,devices} from 'playwright'
const B='http://localhost:4000'
const {token}=await (await fetch(B+'/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'admin@chikisdtv.com',password:'admin123'})})).json()
const intenta=async(n,f)=>{try{await f()}catch(e){console.log('RESP FALLO',n,e.message.slice(0,400))}}
const foto=async(p,n)=>console.log('FOTO',n,(await p.screenshot({type:'jpeg',quality:50})).toString('base64'))
const inicio=t=>{localStorage.setItem('token',t);localStorage.setItem('chikisdtv:asistente-voz','no');localStorage.setItem('chikisdtv:chiki','no');window.__largas=[];try{new PerformanceObserver(l=>l.getEntries().forEach(e=>window.__largas.push(Math.round(e.duration)))).observe({type:'longtask',buffered:true})}catch{}}
const b=await chromium.launch({channel:'chrome'})
const nueva=async(freno=4)=>{const c=await b.newContext({locale:'es-CO',timezoneId:'America/Tegucigalpa',viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2,userAgent:devices['Pixel 7'].userAgent});const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',p.url(),e.message));await p.addInitScript(inicio,token);const s=await c.newCDPSession(p);await s.send('Emulation.setCPUThrottlingRate',{rate:freno});return {c,p,s}}
const dedo=async(s,de,a,x=195)=>{await s.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y:de}]});for(let i=1;i<=12;i++){await s.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:de+(a-de)*i/12}]})}await s.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}



await intenta('uni',async()=>{
const wk=await webkit.launch();
for(const [cel,nav,opc] of [[true,wk,{...devices['iPhone 13'],defaultBrowserType:undefined}],[false,b,{viewport:{width:1360,height:900}}]]){
 const c=await nav.newContext({...opc,locale:'es-CO',timezoneId:'America/Bogota'});await c.addInitScript(inicio,token);
 const p=await c.newPage();const n=cel?'cel':'pc';p.setDefaultTimeout(8000);p.on('pageerror',e=>console.log('ERR',n,e.message.slice(0,200)));
 const menu=()=>p.locator('aside nav');
 await p.goto(B+'/admin');await p.waitForTimeout(3000);if(cel)await p.getByRole('button',{name:'Abrir menú'}).click();await p.waitForTimeout(700);console.log('RESP',n,'menu',JSON.stringify((await menu().innerText()).split('\n').filter(Boolean)));await foto(p,n+'0');
 let k=1;
 for(const [u,t] of [['payments','analisis-pagos'],['devices','analisis-inventario'],['ventas-dispositivos','analisis-dispositivos'],['bajas','analisis-bajas'],['costo-pantalla','analisis-costo-pantalla']])await intenta(n+' '+u,async()=>{
  await p.goto(B+'/admin/'+u);await p.waitForTimeout(2800);const partes=p.getByRole('navigation',{name:/Partes de/});if(k<3||!cel)await foto(p,n+k+'a');
  await partes.getByRole('link',{name:'Análisis'}).click();await p.waitForTimeout(2800);const act=await menu().locator('a').evaluateAll(l=>l.filter(x=>x.className.includes('from-brand-primary')).map(x=>x.innerText));
  console.log('RESP',n,u,'->',new URL(p.url()).pathname,'partes',JSON.stringify(await partes.locator('a').allInnerTexts()),'menu',JSON.stringify(act),'h1',await p.locator('h1').first().innerText(),cel?'barra '+await p.locator('header p').first().innerText():'','ancho',await p.evaluate(()=>{const m=document.querySelector('main');return m.scrollWidth-m.clientWidth}));if(k<3||!cel)await foto(p,n+k+'b');
  await partes.getByRole('link').first().click();await p.waitForTimeout(1200);console.log('RESP',n,'vuelve',new URL(p.url()).pathname);k++});
 if(!cel)await intenta('contraido',async()=>{await p.getByRole('button',{name:'Colapsar menú'}).click();await p.waitForTimeout(600);await foto(p,'pc9')});
 await c.close()}
await wk.close()});
await b.close();console.log('RESP FIN');setTimeout(()=>process.exit(0),3000)
