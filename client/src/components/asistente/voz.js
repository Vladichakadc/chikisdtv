// Voz del asistente: usa la que trae el dispositivo (Web Speech API). Sin costo.
// Solo se aceptan voces instaladas en el equipo (`localService`): las que
// funcionan por internet enviarían a otra empresa los nombres y deudas leídos.
const CLAVE = 'chikisdtv:asistente-voz'
const PREFERIDAS = ['es-co', 'es-mx', 'es-us', 'es-419', 'es-es']
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

const idioma = (v) => String(v.lang || '').toLowerCase().replace('_', '-') // Android usa "es_ES"
// En iPhone y iPad las voces siempre son del equipo, lo diga o no la lista
export function elegirVoz(voces, { apple = false } = {}) {
  const puesto = (v) => { const i = PREFERIDAS.indexOf(idioma(v)); return i < 0 ? PREFERIDAS.length : i }
  return voces.filter(v => (apple || v.localService) && /^es\b/.test(idioma(v))).sort((a, b) => puesto(a) - puesto(b))[0] || null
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
  for (const f of m.filas || []) partes.push(`${f.titulo}: ${f.detalle}.`)
  if (m.masFilas > 0) partes.push(`Y ${m.masFilas} más.`)
  if (m.accion) partes.push(`${m.accion.titulo}: ${m.accion.detalle}.`, 'Confirma o cancela en la pantalla.')
  return partes.map(comoSeDice).filter(Boolean)
}

const motor = () => (typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null)
// El iPad se presenta como Mac, pero con pantalla táctil
const esApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
export const hayMotor = () => !!motor()
const buscarVoz = () => elegirVoz(motor()?.getVoices() || [], { apple: esApple() })
// La lista de voces puede llegar tarde, y el iPhone no avisa cuando llega: se
// pide al abrir el panel para que esté lista al tocar el botón.
export const pedirVoces = () => { motor()?.getVoices() }

export const callar = () => motor()?.cancel()

export const SIN_VOZ = 'Este dispositivo no tiene una voz en español. Instálala en sus ajustes de voz y vuelve a abrir la página.'
export const NO_SONO = 'El navegador no dejó reproducir la voz. Toca Escuchar para intentarlo de nuevo.'

// Empieza a leer. Si no se puede, `alFallar` recibe el motivo para mostrarlo.
export function decir(frases, { alTerminar, alFallar } = {}) {
  const m = motor(), voz = buscarVoz()
  // En iPhone basta pedir español aunque la lista de voces siga vacía
  if (!m || (!voz && !esApple())) { alTerminar?.(); alFallar?.(SIN_VOZ); return }
  m.cancel()
  frases.forEach((frase, i) => {
    const u = new SpeechSynthesisUtterance(frase)
    if (voz) u.voice = voz
    u.lang = voz?.lang.replace('_', '-') || 'es-MX'
    if (i === frases.length - 1) u.onend = () => alTerminar?.()
    u.onerror = (e) => {
      if (i === frases.length - 1) alTerminar?.()
      // Callarla a propósito también llega como error
      if (i === 0 && !['canceled', 'interrupted'].includes(e?.error)) { alTerminar?.(); alFallar?.(NO_SONO) }
    }
    m.speak(u)
  })
}

// El iPhone solo deja hablar si la primera vez es dentro de un toque, y la
// respuesta llega después: se abre el permiso con una frase muda al preguntar.
let abierto = false
export function prepararVoz() {
  const m = motor()
  if (!m || abierto) return
  abierto = true
  const u = new SpeechSynthesisUtterance(' ')
  u.volume = 0
  m.speak(u)
}

export const leerPreferencia = () => { try { return localStorage.getItem(CLAVE) === 'si' } catch { return false } }
export const guardarPreferencia = (v) => { try { localStorage.setItem(CLAVE, v ? 'si' : 'no') } catch { /* sin almacenamiento: vale solo por ahora */ } }
