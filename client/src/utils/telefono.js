// Normaliza un teléfono al formato internacional que espera WhatsApp
// (solo dígitos, con indicativo de país, sin "+"). Reglas, en orden:
//  1. "+…" o "00…": ya trae indicativo → se respeta.
//  2. Con país conocido: si los dígitos ya empiezan por su indicativo (y son
//     largos) se dejan; si no, se antepone (quitando un 0 inicial de troncal,
//     p. ej. Venezuela 0412… → 58 412…).
//  3. Sin país: celular colombiano de 10 dígitos que empieza por 3 → 57…;
//     12 dígitos que empiezan por 573 → ya trae indicativo.
//  4. Si nada aplica, queda como está y se marca "sin indicativo" para avisar.
import { indicativoDe } from '../config/paises'

const LARGO_MIN = 8
const LARGO_MAX = 15

export function normalizarTelefono(raw, pais) {
  const texto = String(raw ?? '').trim()
  let digitos = texto.replace(/\D/g, '')
  if (!digitos) return { numero: '', conIndicativo: false, origen: 'vacio' }

  const largoOk = (n) => n.length >= LARGO_MIN && n.length <= LARGO_MAX

  if (texto.startsWith('+') || digitos.startsWith('00')) {
    if (!texto.startsWith('+')) digitos = digitos.replace(/^00/, '')
    return { numero: digitos, conIndicativo: largoOk(digitos), origen: 'internacional' }
  }

  const codigo = indicativoDe(pais)
  if (codigo) {
    if (digitos.startsWith(codigo) && digitos.length >= codigo.length + 8) {
      return { numero: digitos, conIndicativo: largoOk(digitos), origen: 'pais' }
    }
    const nacional = digitos.replace(/^0/, '')
    const numero = codigo + nacional
    return { numero, conIndicativo: largoOk(numero), origen: 'pais' }
  }

  if (digitos.length === 10 && digitos.startsWith('3')) {
    return { numero: `57${digitos}`, conIndicativo: true, origen: 'colombia' }
  }
  if (digitos.length === 12 && digitos.startsWith('573')) {
    return { numero: digitos, conIndicativo: true, origen: 'colombia' }
  }
  return { numero: digitos, conIndicativo: false, origen: 'sin_indicativo' }
}

// ¿Celular o tablet? En esos equipos WhatsApp se abre en la app; en el
// computador, en WhatsApp Web. (En Windows, Chrome y Edge también permiten
// "compartir" archivos, pero eso abre la hoja de Windows y no WhatsApp Web,
// así que la decisión se toma por el tipo de equipo y no por navigator.share.)
export function esDispositivoMovil(nav = globalThis.navigator) {
  if (!nav) return false
  if (nav.userAgentData && typeof nav.userAgentData.mobile === 'boolean') return nav.userAgentData.mobile
  const ua = String(nav.userAgent || '')
  if (/Android|iPhone|iPad|iPod|Mobile|Silk|Kindle/i.test(ua)) return true
  // iPadOS se presenta como Mac de escritorio, pero tiene pantalla táctil
  return /Macintosh/i.test(ua) && Number(nav.maxTouchPoints) > 1
}

// Enlace de WhatsApp.
//  · Computador con número → web.whatsapp.com/send?phone=…&text=… (chat
//    directo en WhatsApp Web). WhatsApp Web NO sabe abrir /send sin número
//    (queda la página en blanco): sin número se abre su página principal.
//  · Celular → la app directo (abrirEnCelular); api.whatsapp.com/send queda solo
//    por si la app no responde. Se usa api.whatsapp.com y no wa.me: el redirect de wa.me
//    cambia los emojis por U+FFFD (�).
export const WHATSAPP_WEB = 'https://web.whatsapp.com/'
export function urlWhatsAppTexto(numero, texto, { movil = esDispositivoMovil() } = {}) {
  const params = [numero ? `phone=${numero}` : null, texto ? `text=${encodeURIComponent(texto)}` : null].filter(Boolean).join('&')
  if (movil) return `https://api.whatsapp.com/send/${params ? `?${params}` : ''}`
  if (!numero) return WHATSAPP_WEB
  return `https://web.whatsapp.com/send?${params}`
}

// ── Cómo abrir WhatsApp en el computador (preferencia de este navegador) ──
// Una página no puede ver ni usar una pestaña de WhatsApp Web que ya esté
// abierta, ni siquiera la que abrió ella misma: WhatsApp la aísla (envía
// Cross-Origin-Opener-Policy; probado en Chrome con una ventana con nombre).
// Hay tres caminos:
//  · web     → (por defecto) pestaña nueva de WhatsApp Web directo en el chat del
//              cliente. Si había otra, WhatsApp la deja inactiva y sigue en la nueva.
//  · abierta → no se abre nada: el mensaje/imagen queda copiado para pegarlo
//              en la pestaña de WhatsApp Web que ya está abierta.
//  · app     → la app de WhatsApp para computador (whatsapp://), directo en
//              el chat, sin pestañas. Requiere tener la app instalada.
// En el celular siempre se abre la app de WhatsApp, sin pestañas (abrirEnCelular).
export const MODOS_WHATSAPP = {
  web: 'Abrir WhatsApp Web',
  app: 'Abrir la app del computador',
  abierta: 'Solo copiar, yo lo pego',
}
const CLAVE_MODO = 'whatsapp.modo'
export function modoWhatsApp() {
  try { const m = localStorage.getItem(CLAVE_MODO); return MODOS_WHATSAPP[m] ? m : 'web' } catch { return 'web' }
}
export function guardarModoWhatsApp(m) {
  try { localStorage.setItem(CLAVE_MODO, m) } catch { /* sin almacenamiento: se usa el modo por defecto */ }
}

// Enlace whatsapp:// para la app, en el celular y en el computador
export function urlWhatsAppApp(numero, texto) {
  const params = [numero ? `phone=${numero}` : null, texto ? `text=${encodeURIComponent(texto)}` : null].filter(Boolean).join('&')
  return `whatsapp://send${params ? `?${params}` : ''}`
}

// En el celular se llama directo a la app con whatsapp://. Antes se abría una pestaña
// de api.whatsapp.com: el teléfono saltaba a WhatsApp y la pestaña quedaba en blanco.
// Se toca un enlace de verdad, y no location.href, porque Chrome en iPhone pregunta
// menos cuando la salida viene de un enlace. Si la página sigue a la vista no se sabe
// si falló o si falta aceptar el permiso: se avisa con ESE mensaje para abrirlo por el
// enlace web (WhatsAppNoAbrio.jsx), porque en una cola ya se pasó al siguiente cliente.
export const NO_ABRIO = 'chikisdtv:whatsapp-no-abrio'
const ESPERA_APP = 3000
let reloj = null
function abrirEnCelular(numero, texto) {
  clearTimeout(reloj)
  const a = document.createElement('a')
  a.href = urlWhatsAppApp(numero, texto)
  a.style.display = 'none'
  document.body.appendChild(a)
  a.click()
  a.remove()
  let salio = false
  const alSalir = () => { salio = salio || document.hidden }
  document.addEventListener('visibilitychange', alSalir)
  reloj = setTimeout(() => {
    document.removeEventListener('visibilitychange', alSalir)
    if (!salio && !document.hidden) window.dispatchEvent(new CustomEvent(NO_ABRIO, { detail: { url: urlWhatsAppTexto(numero, texto, { movil: true }) } }))
  }, ESPERA_APP)
  return true
}

// Abre WhatsApp según el modo elegido. Debe llamarse dentro del clic (o pocos
// segundos después), si no el navegador bloquea la ventana.
// `siempre`: el botón ya tiene al lado otro de copiar, así que este abre aunque
// hayan elegido solo copiar.
// Devuelve { modo, copiado, abierta } para que la pantalla lo avise.
export function abrirWhatsApp(numero, texto, { modo: elegido = modoWhatsApp(), siempre = false } = {}) {
  const modo = siempre && elegido === 'abierta' ? 'web' : elegido
  const movil = esDispositivoMovil()
  if (movil) {
    return { modo: 'movil', copiado: false, abierta: abrirEnCelular(numero, texto) }
  }
  if (modo === 'abierta') {
    if (texto) navigator.clipboard?.writeText(texto).catch(() => {})
    return { modo, copiado: !!texto, abierta: false }
  }
  if (modo === 'app') {
    // Abre el protocolo sin dejar la página (la app toma el enlace)
    window.location.href = urlWhatsAppApp(numero, texto)
    return { modo, copiado: false, abierta: true }
  }
  const ventana = window.open(urlWhatsAppTexto(numero, texto, { movil: false }), '_blank')
  const copiado = !numero && !!texto
  if (copiado) navigator.clipboard?.writeText(texto).catch(() => {})
  return { modo, copiado, abierta: !!ventana }
}

// Texto del aviso después de abrirWhatsApp (imagen = se copió una imagen)
export function avisoWhatsApp(r, { numero, imagen = false } = {}) {
  const que = imagen ? 'Imagen copiada' : 'Mensaje copiado'
  const chat = numero ? `el chat de +${numero}` : 'el chat del cliente'
  if (r.modo === 'abierta') return { tipo: 'success', texto: `${que} — ve a tu pestaña de WhatsApp, abre ${chat} y ${imagen ? "pégala" : "pégalo"} con Ctrl+V.` }
  if (r.modo === 'app') return { tipo: 'success', texto: imagen ? `${que} — WhatsApp se abre en ${chat}: pégala con Ctrl+V.` : 'Abriendo la app de WhatsApp con el mensaje listo. Si no se abre, elige “Abrir WhatsApp Web”.' }
  if (r.modo === 'movil') return { tipo: 'success', texto: 'Abriendo WhatsApp…' }
  if (!r.abierta) return { tipo: 'warning', texto: `${imagen || r.copiado ? `${que}, pero el` : 'El'} navegador bloqueó la ventana de WhatsApp: permite las ventanas emergentes de este sitio.` }
  if (imagen) return { tipo: 'success', texto: `${que} — pégala en el chat de WhatsApp con Ctrl+V.` }
  if (r.copiado) return { tipo: 'success', texto: `${que} — abre ${chat} en WhatsApp Web y ${imagen ? "pégala" : "pégalo"} con Ctrl+V.` }
  return { tipo: 'success', texto: 'WhatsApp abierto con el mensaje listo — solo dale enviar.' }
}
