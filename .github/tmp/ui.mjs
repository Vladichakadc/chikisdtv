import {chromium} from 'playwright'
import http from 'http'
for(const u of ['https://web.whatsapp.com/','https://web.whatsapp.com/send?phone=573001112233&text=Hola']){const r=await fetch(u,{headers:{'user-agent':'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'}});console.log('RESP',u,r.status,'COOP',r.headers.get('cross-origin-opener-policy'),'| COEP',r.headers.get('cross-origin-embedder-policy'))}
const b=await chromium.launch({channel:'chrome',headless:true})
for(const coop of ['same-origin','same-origin-allow-popups','unsafe-none']){
const s=http.createServer((q,r)=>{r.setHeader('Cross-Origin-Opener-Policy',coop);r.setHeader('content-type','text/html');r.end('<button onclick="window.v=window.open(\'https://web.whatsapp.com/send?phone=573001112233&text=Hola\'+Date.now(),\'chikidstv-whatsapp\')">x</button>')}).listen(4111)
const c=await b.newContext({userAgent:'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'});const p=await c.newPage();await p.goto('http://localhost:4111')
for(let i=0;i<3;i++){await p.bringToFront();await p.click('button');await p.waitForTimeout(6000);console.log('RESP',coop,'toque',i+1,'pestañas de WhatsApp',c.pages().length-1,'handle',await p.evaluate(()=>window.v?'cerrada='+window.v.closed:'null'),c.pages().slice(1).map(x=>x.url().slice(0,80)).join(' , '))}
await c.close();await new Promise(r=>s.close(r))}
await b.close()
