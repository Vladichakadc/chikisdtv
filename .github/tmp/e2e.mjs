import {webkit,chromium} from 'playwright';import fs from 'fs'
const B='http://localhost:4000',j=async(m,u,b,t)=>{const r=await fetch(B+'/api'+u,{method:m,headers:{'content-type':'application/json',...(t&&{authorization:'Bearer '+t})},body:b&&JSON.stringify(b)});const x=await r.text();if(!r.ok)console.log(m,u,r.status,x.slice(0,150));try{return JSON.parse(x)}catch{return x}}
const {token}=await j('POST','/auth/login',{email:'admin@chikisdtv.com',password:'admin123'})
for(const [id,n,a] of [['1','María','Pérez'],['2','Carolina','Hernández'],['3','Luis','Gómez'],['4','Pedro','Rodríguez']])await j('POST','/admin/clients/tabla-clientes',{customerId:id,nombre:n,apellido:a,movil:'300111223'+id,pais:'Colombia'},token)
await j('POST','/admin/cuentas-padre',{cuentaId:'M001',nombreUsuario:'u',contrasena:'c',credito:6,fechaInicio:'2026-01-01',fechaFin:'2027-01-01'},token)
console.log('vocab',(await j('GET','/admin/asistente/vocabulario',null,token)).frases?.length)
const UA='Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/143.0.0.0 Mobile/15E148 Safari/604.1'
for(const [n,m] of [['webkit',webkit],['chromium',chromium]]){
 const b=await m.launch();const c=await b.newContext({viewport:{width:390,height:844},userAgent:UA});const p=await c.newPage()
 p.on('pageerror',e=>console.log(n,'ERR',e.message));p.on('console',m=>{if(m.type()==='error')console.log(n,'consola',m.text().slice(0,200))})
 let wav=null;await p.route('**/prueba.wav',r=>r.fulfill({body:fs.readFileSync(wav),contentType:'audio/wav'}))
 await p.addInitScript(t=>{localStorage.setItem('token',t);localStorage.setItem('chikisdtv:asistente-voz','no');const g=async()=>{const x=new AudioContext();const a=await x.decodeAudioData(await (await fetch('/prueba.wav')).arrayBuffer());const d=x.createMediaStreamDestination(),s=x.createBufferSource();s.buffer=a;s.connect(d);s.start();window.pistas=(window.pistas||[]).concat(d.stream.getTracks());return d.stream};if(!navigator.mediaDevices)Object.defineProperty(navigator,'mediaDevices',{value:{}});navigator.mediaDevices.getUserMedia=g},token)
 await p.goto(B+'/admin/plans');await p.locator('button:visible',{hasText:'Preguntar'}).first().click();const mic=p.locator('[aria-label="Preguntar hablando"]')
 await mic.click();await p.waitForTimeout(300);await p.screenshot({path:n+'_1.png'})
 let t=Date.now();await p.click('text=Descargar');try{await p.waitForSelector('text=Listo. Toca',{timeout:90000})}catch{console.log(n,'NO CARGA',await p.locator('[role=alert]').allTextContents());await p.screenshot({path:n+'_x.png'});await b.close();continue}
 console.log(n,'descarga y carga ms',Date.now()-t);await p.screenshot({path:n+'_2.png'})
 for(const f of fs.readdirSync('.').filter(f=>/^p_.*wav$/.test(f)).sort()){wav=f;const antes=await p.locator('p.self-end').count();t=Date.now();await mic.click();
  try{await p.waitForFunction(k=>document.querySelectorAll('p.self-end').length>k||document.querySelector('[role=alert]'),antes,{timeout:26000});await p.waitForTimeout(700);const y=await p.locator('p.self-end').allTextContents();console.log(n,f,'=>',y.length>antes?y.at(-1):'AVISO '+await p.locator('[role=alert]').allTextContents(),'| total ms',Date.now()-t,'| resp:',(await p.locator('p.leading-relaxed').last().textContent()).slice(0,90))}catch(e){console.log(n,f,'SIN RESPUESTA',e.message.slice(0,80))}}
 console.log(n,'pistas vivas',await p.evaluate(()=>window.pistas.filter(x=>x.readyState==='live').length));await p.screenshot({path:n+'_3.png'})
 // segunda visita: ya descargado
 await p.reload();await p.locator('button:visible',{hasText:'Preguntar'}).first().click();wav='p_1_es_MX-ald-medium.wav';t=Date.now();await mic.click();try{await p.waitForSelector('p.self-end',{timeout:30000});console.log(n,'2a visita ms',Date.now()-t,await p.locator('p.self-end').allTextContents())}catch{console.log(n,'2a visita FALLA',await p.locator('[role=alert]').allTextContents())}
 console.log(n,'peticiones modelo',await p.evaluate(()=>performance.getEntriesByType('resource').filter(r=>/voz/.test(r.name)).map(r=>[r.name.slice(-30),r.transferSize])));await b.close()}
process.exit(0)
