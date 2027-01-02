import {chromium,webkit,devices} from 'playwright'
const B='http://localhost:4000'
const {token}=await (await fetch(B+'/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'admin@chikisdtv.com',password:'admin123'})})).json()
const intenta=async(n,f)=>{try{await f()}catch(e){console.log('RESP FALLO',n,e.message.slice(0,400))}}
const foto=async(p,n)=>console.log('FOTO',n,(await p.screenshot({type:'jpeg',quality:50})).toString('base64'))
const inicio=t=>{localStorage.setItem('token',t);localStorage.setItem('chikisdtv:asistente-voz','no');localStorage.setItem('chikisdtv:chiki','no');window.__largas=[];try{new PerformanceObserver(l=>l.getEntries().forEach(e=>window.__largas.push(Math.round(e.duration)))).observe({type:'longtask',buffered:true})}catch{}}
const b=await chromium.launch({channel:'chrome'})
const nueva=async(freno=4)=>{const c=await b.newContext({locale:'es-CO',timezoneId:'America/Tegucigalpa',viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2,userAgent:devices['Pixel 7'].userAgent});const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',p.url(),e.message));await p.addInitScript(inicio,token);const s=await c.newCDPSession(p);await s.send('Emulation.setCPUThrottlingRate',{rate:freno});return {c,p,s}}
const dedo=async(s,de,a,x=195)=>{await s.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y:de}]});for(let i=1;i<=12;i++){await s.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:de+(a-de)*i/12}]})}await s.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}



await intenta('ofe',async()=>{
const wk=await webkit.launch();
for(const [cel,nav,opc] of [[true,wk,{...devices['iPhone 13'],defaultBrowserType:undefined}],[false,b,{viewport:{width:1360,height:900}}]]){
 const c=await nav.newContext({...opc,locale:'es-CO',timezoneId:'America/Bogota'});await c.addInitScript(inicio,token);
 await c.addInitScript(()=>{window.__abre=[];window.open=(u)=>{window.__abre.push(u);return {closed:false,focus(){},opener:null,location:{}}}});
 const p=await c.newPage();const n=cel?'cel':'pc';p.on('pageerror',e=>console.log('ERR',n,e.message.slice(0,200)));
 await p.goto(B+'/admin/plans');await p.waitForTimeout(3500);await p.getByTitle(/Generar oferta/).click();await p.waitForTimeout(1200);
 const d=p.getByRole('dialog',{name:'Oferta rápida'});
 const grupo=(t)=>d.locator('fieldset',{hasText:t});
 console.log('RESP',n,'pantallas',JSON.stringify(await grupo('Pantallas').first().locator('label').allInnerTexts()),'planes',JSON.stringify(await d.locator('fieldset').nth(1).locator('label').allInnerTexts()));
 await foto(p,n+'1');
 const marca=async(fs,t)=>{await d.locator('fieldset').nth(fs).locator('label',{hasText:t}).first().click({force:true,timeout:5000});await p.waitForTimeout(200)};
 const marcadas=async()=>JSON.stringify(await d.locator('input[type=checkbox]:checked').evaluateAll(x=>x.map(i=>i.parentElement.innerText.trim())));
 await marca(0,/^1 pantalla/);console.log('RESP',n,'no deja vacio',await marcadas());
 await marca(0,/^2 pantallas/);await marca(1,/^Anual/);await marca(1,/^Semestral/);await marca(1,/^Mensual/).catch(()=>{});
 console.log('RESP',n,'marcadas',await marcadas(),'filas',JSON.stringify(await d.locator('li').evaluateAll(l=>l.map(x=>x.innerText.replace(/\n/g,' ')+'='+x.querySelector('input').value))));
 await foto(p,n+'2');const i=d.locator('li input').first();await i.fill('19000');await p.waitForTimeout(200);console.log('RESP',n,'negociado',await d.locator('li').first().innerText());
 await p.getByText('Elige tu plan').scrollIntoViewIfNeeded();await p.waitForTimeout(3000);await foto(p,n+'3');
 console.log('RESP',n,'boton',await d.getByRole('button',{name:/WhatsApp|Preparando|Intentar/}).first().innerText(),'ancho',await p.evaluate(()=>{const v=document.querySelector('.ventana');return v.scrollWidth-v.clientWidth}));
 await d.getByRole('button',{name:'Texto'}).click();await p.waitForTimeout(400);console.log('RESP',n,'texto',JSON.stringify(await d.locator('.whitespace-pre-wrap').innerText()));await p.evaluate(()=>document.querySelector('.ventana').parentElement.scrollTo(0,99999));await foto(p,n+'4');
 await d.getByRole('button',{name:'USD',exact:true}).click();await p.waitForTimeout(300);await p.evaluate(()=>document.querySelector('.ventana').parentElement.scrollTo(0,300));await foto(p,n+'5');
 await c.close()}
await wk.close()});
await b.close();console.log('RESP FIN');setTimeout(()=>process.exit(0),3000)
