import { numerosADigitos } from './numeros'

// Preguntar hablando: usa el dictado del navegador (Web Speech API). Sin costo.
// El asistente nunca ejecuta nada por voz: las acciones se confirman tocando.
const CLAVE = 'chikisdtv:asistente-microfono'
const SILENCIO_MS = 2800 // pausa con la que se entiende que terminó
const MAXIMO_MS = 60000

const Motor = () => (typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null)

// En iPhone solo Safari puede escuchar. Chrome, Firefox, Edge y Opera muestran
// el dictado, pero Apple se lo niega al empezar (service-not-allowed).
export const iosSinDictado = (ua) => /CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|GSA\//.test(ua)
export const puedeEscuchar = () => !!Motor() && !iosSinDictado(navigator.userAgent)

export const AVISO_TECLADO = 'Este navegador no deja usar el micrófono aquí. Toca el micrófono de tu teclado para dictar la pregunta y luego Enviar. En iPhone también puedes abrir la página en Safari.'
export const AVISO_PRIVACIDAD = 'Para convertir tu voz en texto, el navegador puede enviar el audio a su fabricante (Apple, Google o Microsoft). Evita decir contraseñas.'

const BLOQUEADO_IOS = 'El micrófono está bloqueado. En los Ajustes del iPhone entra a tu navegador (por ejemplo, Chrome), activa Micrófono y vuelve a abrir la página.'
const ERRORES = {
  'not-allowed': 'El micrófono está bloqueado. Permítelo en los ajustes del navegador para esta página y vuelve a intentar.',
  'service-not-allowed': AVISO_TECLADO,
  'language-not-supported': AVISO_TECLADO,
  'audio-capture': 'No se encontró un micrófono en este dispositivo.',
  'no-speech': 'No te escuché. Toca el micrófono e intenta de nuevo.',
  network: 'El dictado necesita internet. Revisa la conexión o escribe la pregunta.',
}
// En iPhone el permiso de Chrome también se apaga desde los Ajustes del teléfono
export const mensajeMicrofono = (codigo, ua = '') => (codigo === 'not-allowed' && iosSinDictado(ua) ? BLOQUEADO_IOS : ERRORES[codigo]) || 'No se pudo usar el micrófono. Intenta de nuevo o escribe la pregunta.'

// "eme uno" llega como "M 1" y nadie dice el guion: "M1 pantalla 3" → "M1-3"
export const arreglarDictado = (t) => numerosADigitos(t)
  .replace(/\b(?:eme|m) ?(\d+)(?: ?(?:-|gui[oó]n|raya|pantalla) ?(\d+))?\b/gi, (_, c, p) => (p ? `M${c}-${p}` : `M${c}`))

// Si el navegador tiene español instalado, el audio no sale del equipo
let local = null
export async function revisarLocal() {
  const M = Motor()
  if (!M?.available || local) return
  for (const lang of ['es-CO', 'es-US', 'es-ES']) {
    try { if (await M.available({ langs: [lang], processLocally: true }) === 'available') { local = lang; return } } catch { return }
  }
}
export const faltaAvisar = () => { try { return !local && localStorage.getItem(CLAVE) !== 'si' } catch { return !local } }
export const avisoAceptado = () => { try { localStorage.setItem(CLAVE, 'si') } catch { /* se volverá a preguntar */ } }

// Devuelve { terminar, cancelar }. `alTerminar` recibe lo dicho, ya completo.
export function escuchar({ alOir, alTerminar, alFallar }) {
  const r = new (Motor())()
  let dicho = '', error = null, cancelado = false, pausa = null
  const parar = () => { try { r.stop() } catch { /* ya había parado */ } }
  const tope = setTimeout(parar, MAXIMO_MS)
  r.lang = local || 'es-CO'
  if (local) r.processLocally = true
  r.interimResults = true
  // Sigue oyendo en las pausas cortas. En Android repite el texto: ahí no.
  r.continuous = !/android/i.test(navigator.userAgent)
  r.onresult = (e) => {
    dicho = arreglarDictado(Array.from(e.results, x => x[0].transcript).join(' '))
    alOir(dicho)
    clearTimeout(pausa)
    pausa = setTimeout(parar, SILENCIO_MS)
  }
  r.onerror = (e) => { error = e.error }
  r.onend = () => {
    clearTimeout(tope); clearTimeout(pausa)
    if (cancelado) return
    if (dicho) alTerminar(dicho)
    else alFallar(mensajeMicrofono(!error || error === 'aborted' ? 'no-speech' : error))
  }
  try { r.start() } catch { clearTimeout(tope); cancelado = true; alFallar(mensajeMicrofono()) }
  return { terminar: parar, cancelar: () => { cancelado = true; clearTimeout(tope); clearTimeout(pausa); try { r.abort() } catch { /* nada que cortar */ } } }
}
