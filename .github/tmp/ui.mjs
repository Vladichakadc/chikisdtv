import {chromium,webkit,devices} from 'playwright'
const B='http://localhost:4000'
const {token}=await (await fetch(B+'/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'admin@chikisdtv.com',password:'admin123'})})).json()
const intenta=async(n,f)=>{try{await f()}catch(e){console.log('RESP FALLO',n,e.message.slice(0,400))}}
const foto=async(p,n)=>console.log('FOTO',n,(await p.screenshot({type:'jpeg',quality:50})).toString('base64'))
const inicio=t=>{localStorage.setItem('token',t);localStorage.setItem('chikisdtv:asistente-voz','no');localStorage.setItem('chikisdtv:chiki','no');window.__largas=[];try{new PerformanceObserver(l=>l.getEntries().forEach(e=>window.__largas.push(Math.round(e.duration)))).observe({type:'longtask',buffered:true})}catch{}}
const b=await chromium.launch({channel:'chrome'})
const nueva=async(freno=4)=>{const c=await b.newContext({locale:'es-CO',timezoneId:'America/Tegucigalpa',viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2,userAgent:devices['Pixel 7'].userAgent});const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',p.url(),e.message));await p.addInitScript(inicio,token);const s=await c.newCDPSession(p);await s.send('Emulation.setCPUThrottlingRate',{rate:freno});return {c,p,s}}
const dedo=async(s,de,a,x=195)=>{await s.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y:de}]});for(let i=1;i<=12;i++){await s.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:de+(a-de)*i/12}]})}await s.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}


await intenta('wa',async()=>{const {c,p,s}=await nueva(1);await s.send('Page.enable');s.on('Page.frameRequestedNavigation',e=>console.log('RESP va a',decodeURIComponent(e.url).slice(0,110).replace(/\n/g,' '),e.disposition));await p.goto(B+'/admin/fallas');await p.waitForTimeout(4000);const t=p.getByRole('button',{name:/Preguntarles a todos/});await t.scrollIntoViewIfNeeded();await t.click();await p.waitForTimeout(1500);const d=p.getByRole('dialog');for(let i=0;i<3;i++){await d.getByRole('button',{name:'Enviar',exact:true}).click();await p.waitForTimeout(900);console.log('RESP pestañas',c.pages().length,p.url())}await foto(p,'wa');await p.goto(B+'/admin/clients/101');await p.waitForTimeout(3000);await p.getByRole('button',{name:/WhatsApp/}).first().click();await p.waitForTimeout(1200);console.log('RESP ficha',c.pages().length,p.url());await c.close()})
await b.close();console.log('RESP FIN')
