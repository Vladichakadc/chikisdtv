import {chromium,webkit,devices} from 'playwright'
const B='http://localhost:4000'
const {token}=await (await fetch(B+'/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'admin@chikisdtv.com',password:'admin123'})})).json()
const intenta=async(n,f)=>{try{await f()}catch(e){console.log('RESP FALLO',n,e.message.slice(0,400))}}
const foto=async(p,n)=>console.log('FOTO',n,(await p.screenshot({type:'jpeg',quality:50})).toString('base64'))
const inicio=t=>{localStorage.setItem('token',t);localStorage.setItem('chikisdtv:asistente-voz','no');localStorage.setItem('chikisdtv:chiki','no');window.__largas=[];try{new PerformanceObserver(l=>l.getEntries().forEach(e=>window.__largas.push(Math.round(e.duration)))).observe({type:'longtask',buffered:true})}catch{}}
const b=await chromium.launch({channel:'chrome'})
const nueva=async(freno=4)=>{const c=await b.newContext({locale:'es-CO',timezoneId:'America/Tegucigalpa',viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2,userAgent:devices['Pixel 7'].userAgent});const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',p.url(),e.message));await p.addInitScript(inicio,token);const s=await c.newCDPSession(p);await s.send('Emulation.setCPUThrottlingRate',{rate:freno});return {c,p,s}}
const dedo=async(s,de,a,x=195)=>{await s.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y:de}]});for(let i=1;i<=12;i++){await s.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:de+(a-de)*i/12}]})}await s.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}

await b.close();const w=await webkit.launch()
for(const [n,V] of [['cel',devices['iPhone 14']],['pc',{viewport:{width:1288,height:800}}]])await intenta('plan '+n,async()=>{const c=await w.newContext({...V,locale:'es-CO'});const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',e.message));await p.addInitScript(inicio,token);await p.goto(B+'/admin/clients/101');await p.waitForTimeout(3000);await p.getByRole('button',{name:/Enviar comprobante/}).first().click({timeout:20000});await p.waitForTimeout(1500);const d=p.getByRole('dialog');await foto(p,n+'-todos')
const g=d.getByRole('group',{name:'Plan que le ofreces'});console.log('RESP opciones',n,(await g.innerText()).replace(/\n+/g,' | '))
for(const o of ['1 mes','6 meses','12 meses']){await g.getByText(o,{exact:true}).click();await p.waitForTimeout(200);console.log('RESP',n,o,(await d.locator('.whitespace-pre-wrap').innerText()).split('\n').filter(x=>/plan para renovar|precio|\*Plan/.test(x)).join(' // ').slice(-330))}await foto(p,n+'-doce');await c.close()})
await w.close();console.log('RESP FIN')
