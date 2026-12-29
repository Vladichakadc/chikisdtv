import {chromium} from 'playwright'
const B='http://localhost:4000'
const {token}=await (await fetch(B+'/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'admin@chikisdtv.com',password:'admin123'})})).json()
const b=await chromium.launch({channel:'chrome'})
const abre=async(extra)=>{const c=await b.newContext({locale:'es-CO',timezoneId:'America/Tegucigalpa',...extra});const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',e.message));await p.addInitScript(t=>{localStorage.setItem('token',t);localStorage.setItem('name','Administrador');localStorage.setItem('chikisdtv:asistente-voz','no')},token);return [c,p]}
const PC={viewport:{width:1288,height:669}},CEL={viewport:{width:390,height:844},isMobile:true,hasTouch:true}
const foto=async(p,n,clip)=>console.log('FOTO',n,(await p.screenshot({type:'jpeg',quality:65,...(clip&&{clip})})).toString('base64'))

const ver=async p=>({texto:(await p.locator('body').innerText()).replace(/\n+/g,' | ').slice(0,90),arranque:await p.locator('#arranque').count()})
const cabeza=async r=>{const x=await fetch(B+r);return x.status+' '+x.headers.get('content-type')+' '+x.headers.get('cache-control')}
console.log('RESP cabeceras',await cabeza('/'),'|',await cabeza('/admin'),'|',await cabeza('/inicio/1206x2622.png'))
for(const viejo of [true,false]){const [c,p]=await abre(CEL);await p.route(/fonts\.googleapis/,()=>{}) // Google no contesta
if(viejo)await p.route(u=>u.pathname==='/admin',async r=>{if(r.request().resourceType()!=='document')return r.continue();const x=await r.fetch();let h=await x.text();h=h.replace(` media="print" onload="this.media='all'"`,'').replace(/<div id="root">[\s\S]*?<\/script>/,'<div id="root"></div>');r.fulfill({response:x,body:h})})
p.goto(B+'/admin',{waitUntil:'commit'}).catch(()=>{});await p.waitForTimeout(5000);console.log('RESP Google no contesta |',viejo?'ANTES':'AHORA','|',JSON.stringify(await ver(p).catch(e=>e.message.slice(0,60))));await foto(p,viejo?'antes':'ahora').catch(()=>console.log('RESP sin foto: la página no dibuja'));await c.close()}
{const [c,p]=await abre(CEL);await p.route(/assets\/index-.*\.js/,()=>{});p.goto(B+'/admin',{waitUntil:'commit'}).catch(()=>{});await p.waitForTimeout(2500);console.log('RESP mientras carga',JSON.stringify(await ver(p)));await foto(p,'arranque');await p.waitForTimeout(9500);console.log('RESP a los 12 s',JSON.stringify(await ver(p)));await foto(p,'tarda');await c.close()}
{const [c,p]=await abre(CEL);await p.goto(B+'/admin');await p.waitForTimeout(4000);console.log('RESP normal',JSON.stringify(await ver(p)),'letras',await p.evaluate(()=>document.querySelector('link[href*="css2"]').media),'desborde',await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth));await c.close()}
await b.close()
