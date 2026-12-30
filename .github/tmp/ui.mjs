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
for(const [cli,n] of [['105','sinpago'],['101','conpago']])await intenta(n,async()=>{const c=await w.newContext({...devices['iPhone 14'],locale:'es-CO'});const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',e.message));await p.addInitScript(inicio,token);await p.addInitScript(()=>{Object.defineProperty(navigator,'canShare',{value:()=>true});Object.defineProperty(navigator,'share',{value:d=>{window.__f=d.files[0];return Promise.resolve()}})});await p.goto(B+'/admin/clients/'+cli);await p.waitForTimeout(3000);await p.getByRole('button',{name:/Enviar comprobante/}).first().click({timeout:20000});await p.waitForTimeout(1200);const d=p.getByRole('dialog');const t=d.getByRole('button',{name:'Comprobante',exact:true});if(await t.count())await t.click();await p.waitForTimeout(800)
const quien=async()=>(await d.innerText()).replace(/\n+/g,' | ').slice(0,1500);console.log('RESP',n,await quien())
await d.getByRole('button',{name:'Usuario'}).click();await d.getByRole('button',{name:'Contraseña'}).click();await p.waitForTimeout(1500);await foto(p,n)
await d.locator('ul li label').last().click();await p.waitForTimeout(300);console.log('RESP',n,'tras tocar la última',(await d.innerText()).match(/\d+ incluidas?[^\n]*/)?.[0]);await d.locator('ul li label').last().click();await p.waitForTimeout(300)
await d.getByRole('button',{name:'WhatsApp',exact:true}).click({timeout:20000});await p.waitForTimeout(800);const x=await p.evaluate(async()=>{const r=new FileReader();return await new Promise(ok=>{r.onload=()=>ok(r.result.split(',')[1]);r.readAsDataURL(window.__f)})});console.log('FOTO',n+'-imagen',x);await c.close()})
await w.close();console.log('RESP FIN')
