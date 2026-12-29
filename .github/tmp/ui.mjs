import {chromium} from 'playwright'
const B='http://localhost:4000'
const {token}=await (await fetch(B+'/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'admin@chikisdtv.com',password:'admin123'})})).json()
const b=await chromium.launch({channel:'chrome'})
const uno=async(n,ruta,extra,mov)=>{const c=await b.newContext({viewport:{width:1288,height:669},deviceScaleFactor:2,locale:'es-CO',timezoneId:'America/Tegucigalpa',...extra});const p=await c.newPage();p.on('pageerror',e=>console.log(n,'ERR',e.message));p.on('console',m=>m.type()==='error'&&console.log(n,'CON',m.text().slice(0,200)))
await p.addInitScript(t=>{localStorage.setItem('token',t);localStorage.setItem('name','Administrador')},token)
await p.goto(B+ruta);const l=[];const t0=Date.now()
while(Date.now()-t0<95000){if(mov)await p.mouse.move(600+Math.random()*50,300);await p.waitForTimeout(2500);const s=await p.evaluate(()=>{const e=document.querySelector('aside[aria-label=Chiki] svg.chiki'),r=e?.getBoundingClientRect();return [e?.dataset.estado,Math.round(r?.left||0),document.querySelector('.chiki-globo')?.innerText.split('\n')[0].slice(0,50)||'',!!document.querySelector('[aria-modal="true"],dialog[open],[role="dialog"]')]});l.push(s.join('/'))}
console.log(n,'RESP',l.join('  '));await c.close()}
await Promise.all([uno('dash-mov','/admin',{},true),uno('dash-quieto','/admin',{},false),uno('dash-reduce','/admin',{reducedMotion:'reduce'},true),uno('plan','/admin/planificador',{},true)])
await b.close()
