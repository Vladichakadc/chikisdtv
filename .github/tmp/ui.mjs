import {chromium} from 'playwright'
const B='http://localhost:4000'
const {token}=await (await fetch(B+'/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'admin@chikisdtv.com',password:'admin123'})})).json()
const b=await chromium.launch({channel:'chrome'})
const PC={viewport:{width:1288,height:720}},CEL={viewport:{width:390,height:844},isMobile:true,hasTouch:true}
const abre=async(extra,ruta='/admin/payments')=>{const c=await b.newContext({locale:'es-CO',timezoneId:'America/Tegucigalpa',...extra});const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',e.message));await p.route(/fonts\.g/,x=>x.abort());await p.addInitScript(t=>{localStorage.setItem('token',t);localStorage.setItem('name','Administrador');localStorage.setItem('chikisdtv:asistente-voz','no');localStorage.setItem('chikisdtv:chiki','no')},token);await p.goto(B+ruta);await p.waitForSelector('[data-abrir-chiki]');await p.waitForTimeout(2500);return [c,p]}
const foto=async(p,n)=>console.log('FOTO',n,(await p.screenshot({type:'jpeg',quality:55})).toString('base64'))
const estados=p=>p.evaluate(()=>[...document.querySelectorAll('.chiki')].filter(x=>x.getClientRects().length).map(x=>x.dataset.estado).join(','))

const ctx=async(V,extra={})=>{const c=await b.newContext({locale:'es-CO',timezoneId:'America/Tegucigalpa',...V,...extra});const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',p.url(),e.message));await p.route(/fonts\.g/,x=>x.abort());await p.addInitScript(t=>{localStorage.setItem('token',t);localStorage.setItem('chikisdtv:chiki','no');localStorage.setItem('chikisdtv:asistente-voz','no')},token);return [c,p]}
const intenta=async(n,f)=>{try{await f()}catch(e){console.log('RESP FALLO',n,e.message.slice(0,300))}}
const raya=p=>p.evaluate(()=>{const r=document.querySelector('.t-raya'),t=document.querySelector('[role=tab][aria-selected=true]');if(!r)return null;const a=r.getBoundingClientRect(),z=t.getBoundingClientRect();return {raya:[a.left|0,a.width|0,a.bottom|0],tab:[z.left|0,z.width|0,z.bottom|0]}})
for(const [n,V,x] of [['pc',PC,{}],['cel',CEL,{}],['quieto',PC,{reducedMotion:'reduce'}]]){
const [c,p]=await ctx(V,x)
await intenta(n+' orden',async()=>{await p.goto(B+'/admin/payments');await p.waitForTimeout(2500);const th=p.locator('th[aria-sort]').filter({visible:true}).nth(1);await th.click();await p.waitForTimeout(60);console.log('RESP',n,'tipos',await p.evaluate(()=>JSON.stringify(document.getAnimations().filter(a=>a.effect?.target?.tagName==='TR').reduce((o,a)=>{const k=a.constructor.name+' '+(a.transitionProperty||'');o[k]=(o[k]||0)+1;return o},{}))))})
await intenta(n+' aviso',async()=>{await p.goto(B+'/admin/clients');await p.waitForTimeout(2000);await p.evaluate(()=>{const r=document.getElementById('root'),k=Object.keys(r).find(k=>k.startsWith('__reactContainer'));let hallado=null;const ver=f=>{while(f&&!hallado){const v=f.memoizedProps?.value;if(v?.showToast){hallado=v;return}ver(f.child);f=f.sibling}};ver(r[k]);hallado.showToast('Pago guardado','success');window.__aviso=hallado})
await p.waitForTimeout(80);const o=()=>p.evaluate(()=>{const e=document.querySelector('.t-aviso');return e?[+(+getComputedStyle(e).opacity).toFixed(2),e.hasAttribute('data-cerrando')]:null});console.log('RESP',n,'entrando',JSON.stringify(await o()));await p.waitForTimeout(450);await foto(p,n+'-aviso');console.log('RESP',n,'puesto',JSON.stringify(await o()))
await p.waitForTimeout(2000);await p.evaluate(()=>window.__aviso.showToast('Segundo aviso','error'));await p.waitForTimeout(1800);console.log('RESP',n,'el segundo sigue',JSON.stringify(await o()),await p.locator('.t-aviso').innerText());await p.locator('.t-aviso button').click();await p.waitForTimeout(60);console.log('RESP',n,'cerrando',JSON.stringify(await o()));await p.waitForTimeout(500);console.log('RESP',n,'cerrado',JSON.stringify(await o()))
await p.evaluate(()=>window.__aviso.showToast('Tercero','info'));await p.waitForTimeout(4200);console.log('RESP',n,'se va solo',JSON.stringify(await o()))})
await c.close()}
await b.close();console.log('RESP FIN')
