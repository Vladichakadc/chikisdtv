import {chromium} from 'playwright'
const b=await chromium.launch({channel:'chrome'})
const CEL={viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'es-CO',timezoneId:'America/Tegucigalpa'}
const med=l=>l.sort((a,b)=>a-b)[Math.floor(l.length/2)]
const red=async p=>{const c=await p.context().newCDPSession(p);await c.send('Network.enable');await c.send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:1.6e6/8,uploadThroughput:75e4/8});await c.send('Emulation.setCPUThrottlingRate',{rate:4});let bytes=0;c.on('Network.loadingFinished',e=>bytes+=e.encodedDataLength);return ()=>bytes}
const visible=(p,fn)=>p.waitForFunction(fn,null,{timeout:60000,polling:50})
for(const [n,P] of [['ANTES',4001],['AHORA',4000]]){const B='http://localhost:'+P,r={formulario:[],entrar:[],volver:[],frio:[],kb:[]}
for(let i=0;i<3;i++){const c=await b.newContext(CEL),p=await c.newPage();p.on('pageerror',e=>console.log('ERR',n,e.message));await p.route(/fonts\.g/,x=>x.abort());const bytes=await red(p)
let t=Date.now();p.goto(B+'/admin',{waitUntil:'commit'});await visible(p,()=>{const i=document.querySelector('input[type=password]');if(!i)return false;for(let e=i;e;e=e.parentElement)if(Number(getComputedStyle(e).opacity)<.95)return false;return true});r.formulario.push(Date.now()-t);r.kb.push(bytes()/1024)
await p.fill('input[type=email]','admin@chikisdtv.com');await p.fill('input[type=password]','admin123');await p.waitForTimeout(6000)
if(i===0&&n==='AHORA'&&false)0
const tok=await p.evaluate(()=>1);t=Date.now();await p.keyboard.press('Enter');await visible(p,()=>/Cierre proyectado/.test(document.body.innerText));r.entrar.push(Date.now()-t)
const token=await p.evaluate(()=>localStorage.getItem('token'))
const q=await c.newPage();await q.route(/fonts\.g/,x=>x.abort());await red(q);t=Date.now();q.goto(B+'/admin',{waitUntil:'commit'});await visible(q,()=>/Cierre proyectado/.test(document.body.innerText));r.volver.push(Date.now()-t);await c.close()
const d=await b.newContext(CEL),f=await d.newPage();await f.addInitScript(x=>localStorage.setItem('token',x),token);await f.route(/fonts\.g/,x=>x.abort());const by=await red(f);t=Date.now();f.goto(B+'/admin',{waitUntil:'commit'});await visible(f,()=>/Cierre proyectado/.test(document.body.innerText));r.frio.push(Date.now()-t);if(i===2){await f.waitForTimeout(2500);console.log('RESP',n,'total Dashboard primera vez KB',Math.round(by()/1024));if(P===4000)console.log('FOTO dash',(await f.screenshot({type:'jpeg',quality:60})).toString('base64'))}await d.close()}
console.log('RESP',n,Object.entries(r).map(([k,l])=>k+' '+Math.round(med(l))).join(' | '))}
await b.close()
