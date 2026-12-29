import {chromium} from 'playwright'
const B='http://localhost:4000'
const {token}=await (await fetch(B+'/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'admin@chikisdtv.com',password:'admin123'})})).json()
const b=await chromium.launch({channel:'chrome'})
const abre=async(extra)=>{const c=await b.newContext({locale:'es-CO',timezoneId:'America/Tegucigalpa',...extra});const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',e.message));await p.addInitScript(t=>{localStorage.setItem('token',t);localStorage.setItem('name','Administrador');localStorage.setItem('chikisdtv:asistente-voz','no')},token);return [c,p]}
const PC={viewport:{width:1288,height:669}},CEL={viewport:{width:390,height:844},isMobile:true,hasTouch:true}
const foto=async(p,n,clip)=>console.log('FOTO',n,(await p.screenshot({type:'jpeg',quality:65,...(clip&&{clip})})).toString('base64'))
const est=p=>p.locator('aside[aria-label=Chiki] svg.chiki').getAttribute('data-estado')
const vida=async(n,extra,ruta,seg)=>{const [c,p]=await abre(extra);await p.goto(B+ruta);const v=new Map(),dichos=[];const t0=Date.now();let f=0
const w=extra.viewport.width,h=extra.viewport.height
while(Date.now()-t0<seg*1000){await p.mouse.move(w/2+Math.random()*30,200);await p.waitForTimeout(1200);const e=await est(p);const g=p.locator('.chiki-globo'),hay=await g.count(),t=hay?(await g.innerText().catch(()=>'')).replace(/\n+/g,' | '):''
if(t&&!dichos.includes(t)){dichos.push(t);if(/muévete/.test(t)){await foto(p,n+'-permiso');await p.getByRole('button',{name:'Sí, muévete'}).click();await p.waitForTimeout(900);console.log(n,'RESP tras permiso',await est(p),await p.locator('.chiki-todo').first().evaluate(x=>getComputedStyle(x).animationName))}}
if(!v.has(e)){v.set(e,1);if(!hay&&!['camina','reposo','saluda'].includes(e)&&f<4){f++;await p.waitForTimeout(e==='escala'?2200:500);await foto(p,n+'-'+e,{x:0,y:h-330,width:w,height:330})}}}
console.log(n,'RESP hizo',[...v.keys()].join(','),'| dijo',dichos.join(' || '),'| desborde',await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth))
await c.close()}
const wa=async(n,extra)=>{const [c,p]=await abre(extra);await c.route(/whatsapp\.com/,r=>r.fulfill({contentType:'text/html',body:'wa'}));await p.goto(B+'/admin/fallas');await p.locator('[data-abrir-chiki]').first().click();const d=p.getByRole('dialog',{name:'Chiki, asistente'});await d.waitFor()
await d.getByLabel('Escribe tu pregunta').fill('envíale la solución a Cliente 29');await p.keyboard.press('Enter');await p.waitForTimeout(60);console.log(n,'RESP trabajando',await d.locator('svg.chiki').first().getAttribute('data-estado'))
const bt=d.getByRole('button',{name:'Abrir WhatsApp'});await bt.waitFor({timeout:15000}).catch(()=>{});if(!(await bt.count())){console.log(n,'SIN botón',(await d.innerText()).slice(-400));await c.close();return}
const [pop]=await Promise.all([c.waitForEvent('page',{timeout:8000}).catch(()=>null),bt.click()]);await p.waitForTimeout(700);console.log(n,'RESP abre',pop?pop.url().slice(0,110):'NADA');await foto(p,n+'-wa');console.log(n,'RESP aviso',(await d.getByRole('status').allInnerTexts()).join(' | '),'| selector',await d.getByLabel('Cómo abrir WhatsApp').count());await c.close()}
await Promise.all([vida('pc',PC,'/admin',110),vida('reduce',{...PC,reducedMotion:'reduce'},'/admin/fallas',75),vida('cel',CEL,'/admin/payments',110),wa('wapc',PC),wa('wacel',CEL)])
await b.close()
