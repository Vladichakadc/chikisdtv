import {chromium} from 'playwright'
const B='http://localhost:4000'
const {token}=await (await fetch(B+'/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'admin@chikisdtv.com',password:'admin123'})})).json()
const b=await chromium.launch({channel:'chrome'})
const abre=async(extra)=>{const c=await b.newContext({locale:'es-CO',timezoneId:'America/Tegucigalpa',...extra});const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',e.message));await p.addInitScript(t=>{localStorage.setItem('token',t);localStorage.setItem('name','Administrador');localStorage.setItem('chikisdtv:asistente-voz','no')},token);return [c,p]}
const PC={viewport:{width:1288,height:669}},CEL={viewport:{width:390,height:844},isMobile:true,hasTouch:true}
const foto=async(p,n,clip)=>console.log('FOTO',n,(await p.screenshot({type:'jpeg',quality:65,...(clip&&{clip})})).toString('base64'))

const cab=async(r)=>{const x=await fetch(B+r);return `${x.status} ${x.headers.get('content-type')} ${x.headers.get('cache-control')}`}
const html=await (await fetch(B+'/admin')).text(),js=html.match(/\/assets\/index-[^"]+\.js/)[0]
console.log('RESP archivos | viejo',await cab('/assets/Vieja-abc.js'),'| actual',await cab(js),'| manifest',await cab('/manifest.webmanifest'),'| icono',await cab('/icono-180.png'),'| ruta',await cab('/admin/bajas'))
const man=await (await fetch(B+'/manifest.webmanifest')).json();for(const x of man.icons)console.log('RESP icono',x.src,await cab(x.src))
const flujo=async(n,extra)=>{const [c,p]=await abre({...extra,acceptDownloads:true});await p.goto(B+'/admin/payments');await p.locator('[data-abrir-chiki]').first().click();const d=p.getByRole('dialog',{name:'Chiki, asistente'});await d.waitFor()
const di=async t=>{await d.getByLabel('Escribe tu pregunta').fill(t);await p.keyboard.press('Enter')}
await di('pásame los pagos de este mes en Excel');const bot=d.getByRole('button',{name:/Descargar en Excel/}).last();await bot.waitFor({timeout:15000});const [des]=await Promise.all([p.waitForEvent('download',{timeout:20000}),bot.click()]);const fs=await import('fs');const ruta=await des.path();console.log(n,'RESP bajó',des.suggestedFilename(),fs.statSync(ruta).size,'bytes');await d.getByText('revisa tus descargas').waitFor();await foto(p,n+'-excel');await d.getByRole('button',{name:'Cerrar asistente'}).click()
// Archivo de una versión anterior: falla la primera vez y recarga sola
let veces=0,cargas=0;p.on('load',()=>cargas++);await p.route(/assets\/BajasPage-.*\.js/,r=>(++veces===1?r.fulfill({status:404,body:''}):r.continue()))
await p.evaluate(()=>{history.pushState({},'','/admin/bajas');dispatchEvent(new PopStateEvent('popstate'))});await p.waitForTimeout(6000);console.log(n,'RESP versión nueva | intentos',veces,'recargas',cargas,'| pantalla',(await p.locator('main').innerText()).slice(0,50).replace(/\n+/g,' '))
// Si nunca aparece, no se queda recargando
await p.route(/assets\/PlansPage-.*\.js/,r=>r.fulfill({status:404,body:''}));cargas=0;await p.evaluate(()=>{history.pushState({},'','/admin/plans');dispatchEvent(new PopStateEvent('popstate'))});await p.waitForTimeout(7000);console.log(n,'RESP sin arreglo | recargas',cargas,'|',(await p.locator('main').innerText()).replace(/\n+/g,' | ').slice(0,200),'| Chiki',await p.locator('aside[aria-label=Chiki]').count(),'desborde',await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth));await foto(p,n+'-fallo')
await p.evaluate(()=>{history.pushState({},'','/admin/payments');dispatchEvent(new PopStateEvent('popstate'))});await p.waitForTimeout(2500);console.log(n,'RESP otra página',(await p.locator('main').innerText()).slice(0,40).replace(/\n+/g,' '));await c.close()}
await flujo('pc',PC);await flujo('cel',CEL)
await b.close()
