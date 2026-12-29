import {chromium} from 'playwright'
const B='http://localhost:4000'
const {token}=await (await fetch(B+'/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'admin@chikisdtv.com',password:'admin123'})})).json()
const b=await chromium.launch({channel:'chrome'})
const abre=async(extra)=>{const c=await b.newContext({locale:'es-CO',timezoneId:'America/Tegucigalpa',...extra});const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',e.message));await p.addInitScript(t=>{localStorage.setItem('token',t);localStorage.setItem('name','Administrador');localStorage.setItem('chikisdtv:asistente-voz','no')},token);return [c,p]}
const PC={viewport:{width:1288,height:669}},CEL={viewport:{width:390,height:844},isMobile:true,hasTouch:true}
const foto=async(p,n,clip)=>console.log('FOTO',n,(await p.screenshot({type:'jpeg',quality:65,...(clip&&{clip})})).toString('base64'))

const [c,p]=await abre(CEL);const cdp=await c.newCDPSession(p);let pide=0;p.on('request',r=>{if(/\/api\/admin\/(payments|bajas|fallas|planificador)/.test(r.url())&&r.method()==='GET')pide++})
const T=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]})
const jala=async(y0,y1,{x0=195,x1=195,foto:f}={})=>{await T('touchStart',x0,y0);for(let i=1;i<=12;i++){await T('touchMove',x0+(x1-x0)*i/12,y0+(y1-y0)*i/12);await p.waitForTimeout(16)}if(f)await foto(p,f);const e=await p.locator('[data-jalar]').getAttribute('data-jalar');await T('touchEnd');await p.waitForTimeout(250);const d=await p.locator('[data-jalar]').getAttribute('data-jalar');return `${e} → ${d}`}
const mide=async(n,f)=>{pide=0;const r=await f();await p.waitForTimeout(2500);console.log('RESP',n,'|',r,'| pidió datos',pide,'| ruta',new URL(p.url()).pathname,'| final',await p.locator('[data-jalar]').getAttribute('data-jalar'))}
let cargas=0;p.on('load',()=>cargas++)
await p.goto(B+'/admin/payments');await p.waitForTimeout(3000)
await mide('jalón completo',()=>jala(300,560,{foto:'jala'}));console.log('RESP recargas de toda la página',cargas-1)
await mide('desde el encabezado',()=>jala(30,330))
await mide('corto',()=>jala(300,360));await mide('de lado',()=>jala(400,440,{x0:300,x1:120}));await mide('hacia arriba',()=>jala(600,300))
console.log('RESP bajó la página',await p.locator('main').evaluate(x=>x.scrollTop));await mide('con la página bajada',()=>jala(300,420))
await p.goto(B+'/admin/bajas');await p.waitForTimeout(2500);await mide('en Bajas',()=>jala(300,560))
await p.locator('[data-abrir-chiki]').first().click();await p.getByRole('dialog',{name:'Chiki, asistente'}).waitFor();await p.waitForTimeout(800);await mide('dentro del chat',()=>jala(300,560));await p.getByRole('button',{name:'Cerrar asistente'}).click()
await p.route(u=>u.pathname==='/admin',async r=>{if(r.request().resourceType()==='document')return r.continue();r.fulfill({status:200,contentType:'text/html',body:'<script src="/assets/index-NUEVA.js"></script>'})});cargas=0;await jala(300,560);await p.waitForTimeout(3000);console.log('RESP con versión nueva: recargas',cargas,'ruta',new URL(p.url()).pathname,'desborde',await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth))
await b.close()
