import {chromium,webkit,devices} from 'playwright'
const B='http://localhost:4000'
const {token}=await (await fetch(B+'/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'admin@chikisdtv.com',password:'admin123'})})).json()
const intenta=async(n,f)=>{try{await f()}catch(e){console.log('RESP FALLO',n,e.message.slice(0,400))}}
const foto=async(p,n)=>console.log('FOTO',n,(await p.screenshot({type:'jpeg',quality:50})).toString('base64'))
const inicio=t=>{localStorage.setItem('token',t);localStorage.setItem('chikisdtv:asistente-voz','no');localStorage.setItem('chikisdtv:chiki','no');window.__largas=[];try{new PerformanceObserver(l=>l.getEntries().forEach(e=>window.__largas.push(Math.round(e.duration)))).observe({type:'longtask',buffered:true})}catch{}}
const b=await chromium.launch({channel:'chrome'})
const nueva=async(freno=4)=>{const c=await b.newContext({locale:'es-CO',timezoneId:'America/Tegucigalpa',viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2,userAgent:devices['Pixel 7'].userAgent});const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',p.url(),e.message));await p.addInitScript(inicio,token);const s=await c.newCDPSession(p);await s.send('Emulation.setCPUThrottlingRate',{rate:freno});return {c,p,s}}
const dedo=async(s,de,a,x=195)=>{await s.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y:de}]});for(let i=1;i<=12;i++){await s.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:de+(a-de)*i/12}]})}await s.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}



await intenta('aud',async()=>{
const wk=await webkit.launch();const RUTAS=(process.env.RUTAS||'').split(',').filter(Boolean);
const c=await wk.newContext({...devices['iPhone 13'],defaultBrowserType:undefined,locale:'es-CO',timezoneId:'America/Bogota'});await c.addInitScript(inicio,token);
// Lo que impide ver el encabezado: recortado arriba, tapado por otra cosa o una X que no se distingue
const medir=()=>{const vis=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&r.height>0&&s.visibility!=='hidden'&&+s.opacity>0.05};
 const fijos=[...document.querySelectorAll('.fixed')].filter(e=>vis(e)&&!e.closest('[data-chiki]')&&getComputedStyle(e).pointerEvents!=='none'&&!e.matches('aside')&&e.getBoundingClientRect().height>innerHeight*.5);
 if(!fijos.length)return null;const z=e=>+getComputedStyle(e).zIndex||0;const capa=fijos.filter(e=>e.textContent.trim()).sort((x,y)=>z(y)-z(x)).at(0);if(!capa)return null;
 const xs=[...capa.querySelectorAll('button')].filter(b=>vis(b)&&(b.querySelector('svg.lucide-x')||/^(cerrar|×|✕)/i.test(b.getAttribute('aria-label')||b.textContent.trim())));
 const enc=[...capa.querySelectorAll('h1,h2,h3')].filter(vis)[0]||[...capa.querySelectorAll('p')].filter(vis)[0];
 const ver=e=>{if(!e)return 'no hay';const r=e.getBoundingClientRect(),x=Math.min(innerWidth-2,Math.max(2,r.x+r.width/2)),y=r.y+r.height/2;if(r.top<0||r.left<0||r.right>innerWidth+1||r.bottom>innerHeight)return `fuera ${Math.round(r.left)},${Math.round(r.top)}-${Math.round(r.right)},${Math.round(r.bottom)}`;const t=document.elementFromPoint(x,y);return t&&(e.contains(t)||t.contains(e))?'ok':'tapado por '+(t?t.tagName+'.'+String(t.className.baseVal??t.className).slice(0,50):'nada')};
 const lum=(s)=>{const m=s.match(/[\d.]+/g)?.map(Number)||[0,0,0];const f=v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4};return .2126*f(m[0])+.7152*f(m[1])+.0722*f(m[2])};
 let con='';if(xs[0]){let f=xs[0],bg='';while(f){const s=getComputedStyle(f);if(s.backgroundImage!=='none'){bg='grad '+s.backgroundImage.slice(0,70);break}if(!/rgba\(.*, 0\)|transparent/.test(s.backgroundColor)){bg=s.backgroundColor;break}f=f.parentElement}const col=getComputedStyle(xs[0]).color;const a=lum(col),b=bg.startsWith('grad')?null:lum(bg);con=`${col} sobre ${bg}${b==null?'':' '+((Math.max(a,b)+.05)/(Math.min(a,b)+.05)).toFixed(1)}`}
 const r=capa.getBoundingClientRect(),cont=capa.parentElement?.closest('[style*="transform"],main');
 return{tit:(enc?.textContent||'').trim().slice(0,50),enc:ver(enc),x:xs.length?ver(xs[0]):'SIN X',con,capa:`${Math.round(r.top)}-${Math.round(r.bottom)}/${innerHeight}`}};
const paginas=RUTAS.length?RUTAS:['/admin/bajas','/admin/clients/101','/admin/plans','/admin/gastos-y-metas','/admin/planificador','/admin/clients','/admin/fallas'];
const vistos=new Set();let nf=0;const t0=Date.now();
for(const ruta of paginas){if(Date.now()-t0>13*60e3){console.log('RESP sin tiempo desde',ruta);break}
 const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',ruta,e.message.slice(0,160)));p.on('dialog',d=>d.dismiss().catch(()=>{}));
 const abrir=async()=>{await p.goto(B+ruta);await p.waitForTimeout(2600)};await abrir();
 console.log('RESP pagina',ruta,JSON.stringify(await p.evaluate(()=>{const m=document.querySelector('main');const e=m?.querySelector('h1,h2');const r=e?.getBoundingClientRect();return[location.pathname,e?.textContent.slice(0,40),r&&[Math.round(r.top),Math.round(r.right)],m&&m.scrollWidth-m.clientWidth]})));
 const claves=await p.evaluate(()=>{const m=document.querySelector('main');const s=new Set();return[...m.querySelectorAll('button,[role=button]')].map((b,i)=>{b.dataset.aud=i;const r=b.getBoundingClientRect();const k=[(b.getAttribute('aria-label')||b.title||'').replace(/[A-Z]?\d+[\w-]*/g,'#').split(' ').slice(0,3).join(' '),[...b.querySelectorAll('svg')].map(x=>x.getAttribute('class')).join().replace(/[^a-z-]/g,' ').slice(0,60),b.closest('td')?'':b.textContent.trim().replace(/[\d$.,]+/g,'#').slice(0,24)].join('|');if(r.width===0||b.disabled||s.has(k))return null;s.add(k);return{i,k}}).filter(Boolean).slice(0,34)});
 for(const {i,k} of claves){if(/salir|cerrar sesi/i.test(k))continue;
  let m=null;try{const el=p.locator(`[data-aud="${i}"]`).first();if(!await el.count()){await abrir();await p.evaluate(()=>[...document.querySelector('main').querySelectorAll('button,[role=button]')].forEach((b,i)=>b.dataset.aud=i))}
   await p.locator(`[data-aud="${i}"]`).first().click({timeout:1500});await p.waitForTimeout(650);m=await p.evaluate(medir)}catch(e){continue}
  if(m){const id=ruta+m.tit;if(!vistos.has(id)){vistos.add(id);const mal=m.enc!=='ok'||m.x!=='ok';console.log('RESP',mal?'MAL':'bien',ruta,'«'+k.slice(0,40)+'»',JSON.stringify(m));await foto(p,`v${String(++nf).padStart(2,'0')}${mal?'M':''}`)}
   if(m.x!=='SIN X'){await p.evaluate(()=>{const v=document.querySelector('.ventana');if(v){const r=document.createElement('div');r.style.height='1500px';v.appendChild(r)}})
await p.evaluate(()=>{for(const e of document.querySelectorAll('.fixed,.fixed *')){if(e.scrollHeight>e.clientHeight+4&&/auto|scroll/.test(getComputedStyle(e).overflowY))e.scrollTop=99999}});await p.waitForTimeout(200);const f=await p.evaluate(medir);if(f&&f.tit===m.tit){const k2='fin'+ruta+m.tit;if(!vistos.has(k2)){vistos.add(k2);const mal=f.x!=='ok'||f.enc!=='ok';if(mal||/Oferta|comprob|renovac|gasto|vencer|Historial/i.test(f.tit)){console.log('RESP',mal?'MALFIN':'bienfin',ruta,JSON.stringify(f));await foto(p,`w${String(nf).padStart(2,'0')}${mal?'M':''}`)}}}}
   await p.keyboard.press('Escape');await p.waitForTimeout(250);if(await p.evaluate(medir)){await abrir();await p.evaluate(()=>[...document.querySelector('main').querySelectorAll('button,[role=button]')].forEach((b,i)=>b.dataset.aud=i))}}
  else if(new URL(p.url()).pathname!==ruta){await abrir();await p.evaluate(()=>[...document.querySelector('main').querySelectorAll('button,[role=button]')].forEach((b,i)=>b.dataset.aud=i))}
 }await p.close()}
await wk.close()});
await b.close();console.log('RESP FIN')
