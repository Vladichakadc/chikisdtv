import { callarServidor, consultando, consultar, decirServidor, disponible, prepararAudio } from './vozServidor'

// Voz del asistente. Primero la mexicana de nuestro servidor (vozServidor.js) y,
// si no está, la que trae el dispositivo (Web Speech API). Sin costo.
// Del dispositivo, primero las instaladas en el equipo (`localService`). Las que funcionan por
// internet envían lo leído (nombres, deudas) a la empresa del navegador: solo
// se usan si la persona lo acepta en pantalla (AvisoVoz.jsx).
const CLAVE = 'chikisdtv:asistente-voz'
const CLAVE_INTERNET = 'chikisdtv:asistente-voz-internet'
const PREFERIDAS = ['es-co', 'es-mx', 'es-us', 'es-419', 'es-es']
const MAX_LEIDAS = 6 // una lista larga se ve en pantalla, no se lee completa
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

const idioma = (v) => String(v.lang || '').toLowerCase().replace('_', '-') // Android usa "es_ES"
const mejor = (voces) => {
  const puesto = (v) => { const i = PREFERIDAS.indexOf(idioma(v)); return i < 0 ? PREFERIDAS.length : i }
  return voces.filter(v => /^es\b/.test(idioma(v))).sort((a, b) => puesto(a) - puesto(b))[0] || null
}
// estado: 'lista' · 'internet' (hay voz, pero falta aceptar) · 'falta' (ninguna en español)
// En iPhone y iPad todas son del equipo, lo diga o no la lista, y basta pedir
// español: la lista puede llegar vacía o tarde y sin aviso.
export function elegirVoz(voces, { aceptaInternet = false, apple = false } = {}) {
  if (apple) return { voz: mejor(voces), estado: 'lista' }
  const local = mejor(voces.filter(v => v.localService))
  if (local) return { voz: local, estado: 'lista' }
  const internet = mejor(voces)
  if (!internet) return { voz: null, estado: 'falta' }
  return aceptaInternet ? { voz: internet, estado: 'lista' } : { voz: null, estado: 'internet' }
}

// Lo escrito para leer, dicho como se habla: "$20.000" → "20.000 pesos"
export function comoSeDice(texto) {
  return String(texto ?? '')
    .replace(/US\$([\d,]+(?:\.\d+)?)/g, (_, n) => `${n.replace(/,/g, '').replace('.', ',')} dólares`)
    .replace(/-\$([\d.]*\d)/g, 'menos $1 pesos')
    .replace(/\$([\d.]*\d)/g, '$1 pesos')
    .replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, (f, a, m, d) => (MESES[m - 1] ? `${Number(d)} de ${MESES[m - 1]} de ${a}` : f))
    .replace(/\b([A-Z]+\d+)-(\d+)\b/g, '$1, pantalla $2')
    .replace(/\s*·\s*/g, ', ')
    .replace(/\s+/g, ' ').trim()
}

// Una frase por parte: así se puede callar rápido y no se corta un texto largo
export function frasesDe(m) {
  const partes = String(m.texto || '').split(/(?<=[.?!:])\s+/)
  const filas = m.filas || [], faltan = Math.max(0, filas.length - MAX_LEIDAS) + (m.masFilas || 0)
  for (const f of filas.slice(0, MAX_LEIDAS)) partes.push(f.detalle ? `${f.titulo}: ${f.detalle}.` : `${f.titulo}.`)
  ;(m.pasos || []).forEach((p, i) => partes.push(`Paso ${i + 1}: ${p}`))
  if (m.nota) partes.push(m.nota)
  if (m.estudio?.accion) partes.push(`Lo más importante ahora: ${m.estudio.accion}`)
  if (faltan > 0) partes.push(`Y ${faltan} más.`)
  if (m.accion) partes.push(`${m.accion.titulo}: ${m.accion.detalle}.`, 'Confirma o cancela en la pantalla.')
  return partes.map(comoSeDice).filter(Boolean)
}

const motor = () => (typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null)
const guardado = (clave) => { try { return localStorage.getItem(clave) } catch { return null } }
const guardar = (clave, v) => { try { localStorage.setItem(clave, v ? 'si' : 'no') } catch { /* sin almacenamiento: vale solo por ahora */ } }

// El iPad se presenta como Mac, pero con pantalla táctil
export const esApple = (n = navigator) => /iPhone|iPad|iPod/.test(n.userAgent) || (/Macintosh/.test(n.userAgent) && n.maxTouchPoints > 1)
const vozEquipo = () => elegirVoz(motor()?.getVoices() || [], { aceptaInternet: guardado(CLAVE_INTERNET) === 'si', apple: esApple() })
export const estadoVoz = () => (disponible() ? { voz: null, estado: 'lista' } : vozEquipo())
export const aceptarInternet = () => guardar(CLAVE_INTERNET, true)
// Encendida mientras la persona no la apague
export const leerPreferencia = () => guardado(CLAVE) !== 'no'
export const guardarPreferencia = (v) => guardar(CLAVE, v)

// La lista de voces llega después de abrir la página y no todos los navegadores
// avisan: además del aviso se revisa unas veces.
export function alCambiarVoces(fn) {
  let vivo = true
  consultar().then(() => { if (vivo) fn() })
  const m = motor()
  if (!m) return () => { vivo = false }
  m.addEventListener?.('voiceschanged', fn)
  let veces = 0
  const reloj = setInterval(() => { fn(); if (++veces >= 10 || estadoVoz().estado === 'lista') clearInterval(reloj) }, 400)
  return () => { vivo = false; clearInterval(reloj); m.removeEventListener?.('voiceschanged', fn) }
}

const PAUSA_MS = 250      // Chrome no dice nada si se le habla justo después de callarlo
const ESPERA_MS = 3500    // sin empezar en este tiempo, se intenta otra vez
let turno = 0             // cada lectura nueva deja sin efecto a la anterior
let enCola = []           // sin guardarlas, Chrome las borra de memoria y se corta
let relojes = []
const soltar = () => { relojes.forEach(clearTimeout); relojes = []; enCola = [] }

// Callar sin que nada suene también dejaría muda la lectura que sigue
let callado = 0
const cancelar = (m) => { if (m?.speaking || m?.pending) { m.cancel(); callado = Date.now() } }
export function callar() {
  turno += 1
  soltar()
  callarServidor()
  cancelar(motor())
}

// alFallar: no se pudo reproducir (para decirlo en pantalla en vez de quedar mudo)
export function decir(frases, avisos = {}) {
  // Al abrir, todavía no se sabe si hay voz del servidor: se espera la respuesta
  const espera = frases.length ? consultando() : null
  if (!espera && !disponible()) { decirEquipo(frases, avisos); return }
  callar()
  const mio = turno
  const leer = () => {
    if (mio !== turno) return
    if (!disponible()) { decirEquipo(frases, avisos); return }
    decirServidor(frases, {
      alTerminar: () => { if (mio === turno) avisos.alTerminar?.() },
      alFallar: (resto) => { if (mio === turno) decirEquipo(resto, avisos) },
    })
  }
  if (espera) espera.then(leer)
  else leer()
}

function decirEquipo(frases, { alTerminar, alFallar } = {}) {
  const m = motor(), { voz, estado } = vozEquipo()
  if (!m || estado !== 'lista' || !frases.length) { alTerminar?.(); if (frases.length) alFallar?.(); return }
  callar()
  const espera = Math.max(0, callado + PAUSA_MS - Date.now())
  const mio = turno
  const vigente = () => mio === turno
  const cerrar = (fallo) => {
    if (!vigente()) return
    turno += 1
    soltar()
    if (fallo) cancelar(m)
    alTerminar?.()
    if (fallo) alFallar?.()
  }
  let empezo = false
  const intentar = (ultimo) => {
    if (!vigente()) return
    m.resume?.() // quedó en pausa en otra pestaña o al bloquear el celular
    enCola = frases.map((frase, i) => {
      const u = new SpeechSynthesisUtterance(frase)
      if (voz) u.voice = voz
      u.lang = voz?.lang.replace('_', '-') || 'es-MX'
      u.onstart = () => { empezo = true }
      if (i === frases.length - 1) u.onend = () => cerrar(false)
      u.onerror = (e) => { if (!['interrupted', 'canceled'].includes(e.error)) cerrar(true) }
      return u
    })
    enCola.forEach(u => m.speak(u))
    relojes.push(setTimeout(() => {
      if (!vigente()) return
      if (empezo) { vigilarFinal(); return }
      if (ultimo) { cerrar(true); return }
      m.cancel() // sin condición: a veces queda trabado sin decir que está ocupado
      relojes.push(setTimeout(() => intentar(true), PAUSA_MS))
    }, ESPERA_MS))
  }
  // Chrome a veces no avisa que terminó: el botón no puede quedarse en "Detener"
  const vigilarFinal = () => {
    if (!vigente()) return
    if (!m.speaking && !m.pending) { cerrar(false); return }
    relojes.push(setTimeout(vigilarFinal, 1000))
  }
  if (espera) relojes.push(setTimeout(() => intentar(false), espera))
  else intentar(false) // sin espera: el iPhone exige que sea dentro del toque
}

// El iPhone solo deja hablar si la primera vez es dentro de un toque, y la
// respuesta llega después: se abre el permiso con una frase muda al preguntar.
let abierto = false
export function prepararVoz() {
  consultar()
  prepararAudio()
  const m = motor()
  if (!m || abierto) return
  abierto = true
  const u = new SpeechSynthesisUtterance(' ')
  u.volume = 0
  m.speak(u)
}

// Dónde se instala una voz en español, según el equipo
export function pasosInstalar(agente = navigator.userAgent) {
  if (/android/i.test(agente)) return ['Abre Ajustes y busca "texto a voz".', 'Toca el engranaje junto a "Servicios de voz de Google" y luego "Instalar datos de voz".', 'Elige Español y descárgalo.']
  if (/iphone|ipad|mac os/i.test(agente)) return ['Abre Ajustes y entra a Accesibilidad.', 'Entra a Contenido hablado y luego a Voces.', 'Elige Español y descarga una voz.']
  if (/windows/i.test(agente)) return ['Abre Configuración de Windows y entra a "Hora e idioma".', 'Entra a Voz y toca "Agregar voces".', 'Elige Español (México) y espera a que se instale.', 'Cierra el navegador por completo y vuelve a abrirlo.']
  return ['Instala una voz en español en los ajustes de voz de tu equipo.', 'Cierra el navegador y vuelve a abrirlo.']
}
