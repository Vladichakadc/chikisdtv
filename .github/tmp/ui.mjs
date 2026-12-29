import {chromium} from 'playwright'
import fs from 'fs'
const B='http://localhost:4000'
const {token}=await (await fetch(B+'/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'admin@chikisdtv.com',password:'admin123'})})).json()
const b=await chromium.launch({channel:'chrome'})
const abrir=async(w,h)=>{const c=await b.newContext({viewport:{width:w,height:h},isMobile:true,hasTouch:true,locale:'es-CO',timezoneId:'America/Tegucigalpa'});const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',e.message));await p.addInitScript(t=>{localStorage.setItem('token',t);localStorage.setItem('name','Administrador');localStorage.setItem('chikisdtv:asistente-voz','no')},token);return [c,p]}
const [c0,p0]=await abrir(1280,900);await p0.goto(B+'/admin');await p0.waitForTimeout(2000)
const rutas=await p0.evaluate(()=>[...new Set([...document.querySelectorAll('a[href^="/admin"]')].map(a=>a.getAttribute('href')))]);await c0.close()
console.log('RESP rutas',rutas.join(' '))
for(const [w,h] of [[390,844]]){const [c,p]=await abrir(w,h)
for(const r of rutas){await p.goto(B+r);await p.waitForTimeout(1200)
const vistas=await p.evaluate(()=>[...document.querySelectorAll('[role=tab]')].map(t=>t.textContent.trim()))
for(let i=0;i<Math.max(1,vistas.length);i++){if(i){await p.getByRole('tab').nth(i).click().catch(()=>{});await p.waitForTimeout(900)}
const d=await p.evaluate(()=>{const W=innerWidth,m=document.querySelector('main')||document.body,vis=e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&!e.closest('.sr-only,[aria-hidden=true],aside')};
const corre=e=>{for(let x=e.parentElement;x;x=x.parentElement){const o=getComputedStyle(x);if(/auto|scroll/.test(o.overflowX)&&x!==m&&x.scrollWidth>x.clientWidth+1)return true}return false};
const n=e=>(e.getAttribute('aria-label')||e.textContent||e.placeholder||e.tagName).trim().replace(/\s+/g,' ').slice(0,32);
const fuera=[...m.querySelectorAll('*')].filter(e=>vis(e)&&!e.closest('svg')&&e.getBoundingClientRect().right>W+2&&!corre(e)).map(n);
const chicos=[...m.querySelectorAll('button,a[href],select,input:not([type=hidden])')].filter(e=>{if(!vis(e))return false;const r=e.getBoundingClientRect(),l=e.closest('label')?.getBoundingClientRect();return Math.max(r.height,l?.height||0)<36}).map(e=>n(e)+' '+Math.round(e.getBoundingClientRect().height));
const zoom=[...m.querySelectorAll('input,select,textarea')].filter(e=>vis(e)&&!/checkbox|radio/.test(e.type)&&parseFloat(getComputedStyle(e).fontSize)<16).map(e=>n(e)+' '+getComputedStyle(e).fontSize);
const mini=new Map();for(const e of m.querySelectorAll('*')){if(e.closest('svg')||!vis(e)||![...e.childNodes].some(x=>x.nodeType===3&&x.textContent.trim()))continue;const f=parseFloat(getComputedStyle(e).fontSize);if(f<11.5)mini.set(f,(mini.get(f)||0)+1)}
const cortado=[...m.querySelectorAll('h1,h2,h3,p,button,strong')].filter(e=>vis(e)&&e.scrollWidth>e.clientWidth+2&&getComputedStyle(e).textOverflow==='ellipsis').map(n);
const u=l=>[...new Set(l)].slice(0,7).join(' ; ')+(l.length>7?' (+'+(l.length-7)+')':'');
return {des:Math.max(m.scrollWidth-m.clientWidth,document.documentElement.scrollWidth-W),alto:m.scrollHeight,fuera:u(fuera),chicos:u(chicos),zoom:u(zoom),mini:[...mini].map(x=>x.join('x')).join(','),cortado:u(cortado)}})
console.log(w,'RESP',r,vistas[i]||'',JSON.stringify(d))
if(w===390&&i===0&&/fallas|payments|cuentas|planif/.test(r))console.log('FOTO','m'+r.replace(/\W+/g,'_'),(await p.screenshot({type:'jpeg',quality:55})).toString('base64'))}}
await c.close()}

const viva=async(n,w,h,hora,movil)=>{const c=await b.newContext({viewport:{width:w,height:h},isMobile:movil,hasTouch:movil,locale:'es-CO',timezoneId:'America/Tegucigalpa'});const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',e.message))
await p.addInitScript(t=>{localStorage.setItem('token',t);localStorage.setItem('name','Administrador');localStorage.setItem('chikisdtv:asistente-voz','no')},token)
await p.clock.install({time:new Date(hora)});await p.goto(B+'/admin/clients');await p.waitForTimeout(1500)
const g=p.locator('.chiki-globo'),est=()=>p.locator('aside[aria-label=Chiki] svg.chiki').getAttribute('data-estado'),x=()=>p.evaluate(()=>Math.round(document.querySelector('[data-abrir-chiki]').getBoundingClientRect().left))
const foto=async q=>console.log('FOTO',n+'-'+q,(await p.screenshot({type:'jpeg',quality:60,clip:{x:0,y:h-330,width:w,height:330}})).toString('base64')),pasa=async ms=>{await p.clock.runFor(ms);await p.waitForTimeout(250)}
await pasa(20000)
// abrir y cerrar el chat: el foco vuelve a él y antes se quedaba quieto
await p.locator('[data-abrir-chiki]').first().click();await p.getByRole('dialog',{name:'Chiki, asistente'}).waitFor();await p.getByRole('button',{name:'Cerrar asistente'}).click();await p.mouse.move(w/2,200)
const vistos=new Set(),xs=new Set(),fotos=new Set();for(let i=0;i<70;i++){await p.mouse.move(w/2+i%5,200);await pasa(1500);const e=await est();vistos.add(e);xs.add(await x());if(['juega','hambre','bosteza','cansado','estira','duerme','piensa'].includes(e)&&!fotos.has(e)&&!(await g.count())){fotos.add(e);await foto(e)}
if(await g.count()){const t=(await g.innerText()).replace(/\n+/g,' | ');if(!vistos.has(t)){vistos.add(t);console.log(n,'RESP dice',t);if(fotos.size<9&&/hambre|sue|balón|seguido/.test(t)&&!fotos.has('g')){fotos.add('g');await foto('globo');const bt=g.getByRole('button',{name:/Darle|duerma|Patear|descanse/});if(await bt.count()){await bt.click();await p.waitForTimeout(400);console.log(n,'RESP atendido',await est());await foto('atendido');await pasa(6000);await pasa(4000);console.log(n,'RESP luego',(await g.innerText().catch(()=>'-')).replace(/\n+/g,' | '),await est())}}}}}
console.log(n,'RESP estados',[...vistos].filter(v=>v.length<12).join(','),'| lugares',xs.size,'| desborde',await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth))
await p.evaluate(()=>window.dispatchEvent(new Event('resize')));const x0=await x();let ok=false;for(let i=0;i<30&&!ok;i++){await p.mouse.move(w/2+i%5,200);await pasa(1500);ok=(await est())==='camina'}console.log(n,'RESP camina tras cambiar tamaño',ok)
if(!movil){const r=await p.locator('[data-abrir-chiki]').first().boundingBox();await p.mouse.move(r.x+50,r.y+50);await p.mouse.down();await p.mouse.move(r.x-60,r.y-130,{steps:4});await p.mouse.move(r.x-160,r.y-300,{steps:4});console.log(n,'RESP cuelga',await est());await p.mouse.up();await p.waitForTimeout(300);console.log(n,'RESP solto',await est());await foto('mareado')}
await c.close()}
await viva('almuerzo',1280,800,'2026-12-29T12:30:00-06:00',false);await viva('tarde',390,844,'2026-12-29T15:30:00-06:00',true);await viva('noche',390,844,'2026-12-29T23:10:00-06:00',true)
await b.close()
