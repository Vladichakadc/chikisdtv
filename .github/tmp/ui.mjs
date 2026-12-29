import {chromium} from 'playwright'
const B='http://localhost:4000'
const {token}=await (await fetch(B+'/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'admin@chikisdtv.com',password:'admin123'})})).json()
const b=await chromium.launch({channel:'chrome'})
for(const [n,w,h] of [['cel',390,844],['chico',320,568],['pc',1280,900]]){
const c=await b.newContext({viewport:{width:w,height:h},isMobile:w<500,hasTouch:w<500,locale:'es-CO'});const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',e.message))
await p.addInitScript(t=>{localStorage.setItem('token',t);localStorage.setItem('name','Administrador');localStorage.setItem('chikisdtv:asistente-voz','no')},token)
await p.goto(B+'/admin/fallas');const s=p.locator('section',{has:p.getByRole('heading',{name:'Estado de las cuentas'})});await s.waitFor()
await p.waitForTimeout(1000);await s.scrollIntoViewIfNeeded()
console.log('FOTO',n+'-mapa',(await s.screenshot({type:'jpeg',quality:80})).toString('base64'))
console.log(n,'RESP',(await s.getByRole('button').evaluateAll(l=>l.map(x=>x.ariaLabel).filter(x=>/abierta/.test(x)))).join(' | '))
console.log(n,'RESP desborde',await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth))
await c.close()}
await b.close()
