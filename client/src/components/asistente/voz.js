// Voz del asistente: usa la que trae el dispositivo (Web Speech API). Sin costo.
// Solo se aceptan voces instaladas en el equipo (`localService`): las que
// funcionan por internet enviarían a otra empresa los nombres y deudas leídos.
const CLAVE = 'chikisdtv:asistente-voz'
const PREFERIDAS = ['es-co', 'es-mx', 'es-us', 'es-419', 'es-es']
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

const idioma = (v) => String(v.lang || '').toLowerCase().replace('_', '-') // Android usa "es_ES"
export function elegirVoz(voces) {
  const puesto = (v) => { const i = PREFERIDAS.indexOf(idioma(v)); return i < 0 ? PREFERIDAS.length : i }
  return voces.filter(v => v.localService && /^es\b/.test(idioma(v))).sort((a, b) => puesto(a) - puesto(b))[0] || null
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
export const vozDisponible = () => elegirVoz(motor()?.getVoices() || [])
// La lista de voces puede llegar después de abrir la página
export function alCambiarVoces(fn) {
  const m = motor()
  m?.addEventListener?.('voiceschanged', fn)
  return () => m?.removeEventListener?.('voiceschanged', fn)
}

export const callar = () => motor()?.cancel()

export function decir(frases, { alTerminar } = {}) {
  const m = motor(), voz = vozDisponible()
  if (!m || !voz) { alTerminar?.(); return }
  m.cancel()
  frases.forEach((frase, i) => {
    const u = new SpeechSynthesisUtterance(frase)
    u.voice = voz
    u.lang = voz.lang
    if (i === frases.length - 1) { u.onend = alTerminar; u.onerror = alTerminar }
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
