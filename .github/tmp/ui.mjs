import {chromium,webkit,devices} from 'playwright'
const B='http://localhost:4000'
const {token}=await (await fetch(B+'/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'admin@chikisdtv.com',password:'admin123'})})).json()
const intenta=async(n,f)=>{try{await f()}catch(e){console.log('RESP FALLO',n,e.message.slice(0,400))}}
const foto=async(p,n)=>console.log('FOTO',n,(await p.screenshot({type:'jpeg',quality:50})).toString('base64'))
const inicio=t=>{localStorage.setItem('token',t);localStorage.setItem('chikisdtv:asistente-voz','no');localStorage.setItem('chikisdtv:chiki','no');window.__largas=[];try{new PerformanceObserver(l=>l.getEntries().forEach(e=>window.__largas.push(Math.round(e.duration)))).observe({type:'longtask',buffered:true})}catch{}}
const b=await chromium.launch({channel:'chrome'})
const nueva=async(freno=4)=>{const c=await b.newContext({locale:'es-CO',timezoneId:'America/Tegucigalpa',viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2,userAgent:devices['Pixel 7'].userAgent});const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',p.url(),e.message));await p.addInitScript(inicio,token);const s=await c.newCDPSession(p);await s.send('Emulation.setCPUThrottlingRate',{rate:freno});return {c,p,s}}
const dedo=async(s,de,a,x=195)=>{await s.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y:de}]});for(let i=1;i<=12;i++){await s.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:de+(a-de)*i/12}]})}await s.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}



await intenta('chat',async()=>{const c=await b.newContext({...devices['Pixel 7'],defaultBrowserType:undefined,locale:'es-CO',timezoneId:'America/Bogota'});const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',e.message));await p.addInitScript(inicio,token);await p.goto(B+'/admin/analisis-financiero');await p.waitForTimeout(4000);await p.getByRole('button',{name:/Preguntar|Chiki/}).last().click();await p.waitForTimeout(2500);const d=p.locator('textarea,input[type=text]').last();let n=0;for(const q of ['Genera conclusiones financieras','Estado de resultados de noviembre','Indicadores financieros','cuanto debo pagar de iva']){await d.fill(q);await d.press('Enter');await p.waitForTimeout(4500);await foto(p,'c'+(++n));const t=await p.evaluate(()=>document.querySelector('[role=dialog],aside.fixed,[aria-label*=Chiki]')?.innerText||document.body.innerText);console.log('RESP',q,'|',t.slice(-1500).replace(/\n+/g,' / '))}});
await b.close();console.log('RESP FIN')
