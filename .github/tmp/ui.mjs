import {chromium} from 'playwright'
import fs from 'fs'
const B='http://localhost:4000'
const {token}=await (await fetch(B+'/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'admin@chikisdtv.com',password:'admin123'})})).json()
const b=await chromium.launch({channel:'chrome'})
const abrir=async(w,h)=>{const c=await b.newContext({viewport:{width:w,height:h},isMobile:true,hasTouch:true,locale:'es-CO',timezoneId:'America/Tegucigalpa'});const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',e.message));await p.addInitScript(t=>{localStorage.setItem('token',t);localStorage.setItem('name','Administrador');localStorage.setItem('chikisdtv:asistente-voz','no')},token);return [c,p]}
const [c0,p0]=await abrir(1280,900);await p0.goto(B+'/admin');await p0.waitForTimeout(2000)
const rutas=await p0.evaluate(()=>[...new Set([...document.querySelectorAll('a[href^="/admin"]')].map(a=>a.getAttribute('href')))]);await c0.close()
console.log('RESP rutas',rutas.join(' '))
for(const [w,h] of [[390,844],[320,568]]){const [c,p]=await abrir(w,h)
for(const r of rutas){await p.goto(B+r);await p.waitForTimeout(1800)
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
if(w===390&&i===0)console.log('FOTO','m'+r.replace(/\W+/g,'_'),(await p.screenshot({type:'jpeg',quality:55})).toString('base64'))}}
await c.close()}
{const [c,p]=await abrir(390,844);const caja=()=>p.evaluate(()=>{const r=document.querySelector('[data-abrir-chiki]').getBoundingClientRect();return [r.left,r.top,r.width,r.height].map(Math.round)});const g=p.locator('.chiki-globo'),est=()=>p.locator('aside[aria-label=Chiki] svg').getAttribute('data-estado')
const foto=async q=>console.log('FOTO','c'+q,(await p.screenshot({type:'jpeg',quality:60})).toString('base64')),pasa=async ms=>{await p.clock.runFor(ms);await p.waitForTimeout(450)}
await p.clock.install();await p.goto(B+'/admin/planificador');await p.waitForTimeout(2000);await pasa(2500);console.log('RESP saludo',(await g.innerText().catch(()=>'-')).replace(/\n+/g,' | '));await pasa(15000);await pasa(6500);console.log('RESP recogido',await caja(),await est());await foto('1recogido')
for(let i=0;i<14&&!(await g.count());i++){await p.touchscreen.tap(200,300);await pasa(15000)}
console.log('RESP pagina',(await g.innerText().catch(()=>'-')).replace(/\n+/g,' | '));await foto('2pagina')
await p.getByRole('button',{name:'Otra cosa'}).click().catch(e=>console.log('ERR otra',e.message.slice(0,200)));await p.waitForTimeout(1200);console.log('RESP otra',(await g.innerText().catch(()=>'-')).replace(/\n+/g,' | '));await foto('3otra')
await p.getByRole('button',{name:'Cerrar lo que dice Chiki'}).click().catch(()=>{});await p.waitForTimeout(300)
await p.evaluate(()=>window.dispatchEvent(new CustomEvent('chikisdtv:aviso',{detail:'success'})));await p.waitForTimeout(200);console.log('RESP exito',await est());await pasa(2600);await p.evaluate(()=>window.dispatchEvent(new CustomEvent('chikisdtv:aviso',{detail:'error'})));await p.waitForTimeout(200);console.log('RESP error',await est());await pasa(2600)
const r=await caja();await p.mouse.move(r[0]+30,r[1]+20);await p.mouse.down();await p.mouse.move(r[0]-20,r[1]-120,{steps:4});await p.mouse.move(r[0]-60,r[1]-260,{steps:4});await foto('4cuelga');await p.mouse.up();await p.waitForTimeout(500);console.log('RESP solto',await est(),await caja());await foto('5mareado');await pasa(2500)
await p.locator('[data-abrir-chiki]').first().click();await p.getByRole('dialog',{name:'Chiki, asistente'}).waitFor();await p.waitForTimeout(1500);await foto('6chat');console.log('RESP chips',(await p.getByRole('dialog').getByRole('button').allInnerTexts()).join(' | ').replace(/\n/g,' '))
await c.close()}
await b.close()
