// Micrófono para los navegadores sin dictado propio (Chrome en iPhone, Firefox).
// Vosk (Apache 2.0) convierte la voz en texto DENTRO del equipo: el audio no se
// guarda ni sale de aquí. El modelo pesa 40 MB, se descarga una vez y queda en
// el navegador. `frases` (GET /asistente/vocabulario) le enseña las palabras del
// negocio y los nombres de los clientes: sin ellas se equivoca mucho más.
import { arreglarDictado } from './microfono'

const MODELO = '/voz/vosk-model-small-es-0.42.tar.gz'
const CLAVE = 'chikisdtv:asistente-modelo-voz'
const PAUSA_MS = 2500    // silencio con el que se entiende que terminó
const SIN_VOZ_MS = 12000 // tocó y no dijo nada
const SOLO_RUIDO_MS = 7000 // suena algo, pero ya no salen palabras (un televisor)
const MAXIMO_MS = 60000
const CIERRE_MS = 30000  // un teléfono lento tarda en ponerse al día

const Audio = () => window.AudioContext || window.webkitAudioContext
export const puedeLocal = () => typeof window !== 'undefined' && !!Audio() && !!navigator.mediaDevices?.getUserMedia && typeof WebAssembly === 'object'
export const descargado = () => { try { return localStorage.getItem(CLAVE) === MODELO } catch { return false } }

let modelo = null
export function cargarModelo() {
  modelo ??= import('vosk-browser')
    .then(v => (v.createModel || v.default.createModel)(MODELO))
    .then((m) => { m.setLogLevel?.(-2); try { localStorage.setItem(CLAVE, MODELO) } catch { /* volverá a preguntar */ } return m })
    .catch((e) => { modelo = null; throw e })
  return modelo
}
// Ocupa memoria: se suelta al cerrar el panel
export function soltarModelo() {
  const m = modelo
  modelo = null
  m?.then(x => x.terminate()).catch(() => {})
}

const codigoDe = (e) => ({ NotAllowedError: 'not-allowed', SecurityError: 'not-allowed', NotFoundError: 'audio-capture' }[e?.name] || 'otro')
const limpio = (t) => String(t || '').replace(/\[unk\]/g, ' ').replace(/\s+/g, ' ').trim()

// Con las frases del negocio acierta nombres y códigos, pero si la pregunta usa
// otras palabras las cambia por parecidas, y se nota en la confianza: medido con
// voces de prueba, casi 1 cuando acierta y menos cuando fuerza.
export function esSegura({ texto, palabras }) {
  if (!texto || !palabras.length || /\[unk\]/.test(texto)) return false
  const c = palabras.map(p => p.conf)
  return Math.min(...c) >= 0.85 && c.reduce((a, b) => a + b, 0) / c.length >= 0.97
}

// ¿Hay alguien hablando? Compara cada trozo con el ruido de fondo del lugar
export function crearOido() {
  let fondo = 0.01, seguidos = 0
  return (trozo) => {
    let suma = 0
    for (let i = 0; i < trozo.length; i++) suma += trozo[i] * trozo[i]
    const fuerza = Math.sqrt(suma / trozo.length)
    fondo = fuerza < fondo ? fondo * 0.7 + fuerza * 0.3 : Math.min(fondo * 1.01, 0.05)
    seguidos = fuerza > Math.max(0.006, fondo * 2.5) ? seguidos + 1 : 0
    return seguidos >= 2 // un golpe suelto no es una voz
  }
}

// Un reconocedor que junta todo lo dicho. El motor parte el texto en cada pausa
// corta: eso no es el final de la pregunta. Responde una vez por cada trozo, y
// contándolas se sabe cuándo ya oyó todo.
function transcriptor(m, hz, frases, alAvanzar) {
  const r = frases ? new m.KaldiRecognizer(hz, JSON.stringify([...frases, '[unk]'])) : new m.KaldiRecognizer(hz)
  r.setWords(true)
  const partes = [], palabras = []
  let enviados = 0, recibidos = 0, cerrar = null, parcial = ''
  const fin = () => {
    if (!cerrar) return
    if (parcial) partes.push(parcial) // no alcanzó a terminar: vale lo que iba
    const texto = partes.join(' ')
    cerrar({ texto, palabras })
    cerrar = null
    r.remove()
  }
  const recibir = () => { recibidos += 1; if (cerrar && recibidos > enviados) fin() }
  r.on('partialresult', (x) => {
    const t = limpio(x.result.partial)
    if (t && t !== parcial) alAvanzar?.()
    parcial = t
    recibir()
  })
  r.on('result', (x) => {
    parcial = ''
    if (limpio(x.result.text)) { partes.push(x.result.text); palabras.push(...(x.result.result || [])) }
    recibir()
  })
  return {
    dar: (trozo) => { enviados += 1; r.acceptWaveformFloat(trozo, hz) },
    terminar: () => new Promise((listo) => { cerrar = listo; r.retrieveFinalResult(); setTimeout(fin, CIERRE_MS) }),
    soltar: () => { cerrar = null; r.remove() },
  }
}

// Mismo trato que escuchar() de microfono.js. Se llama dentro del toque: el
// iPhone exige abrir el audio ahí. Lo que se diga mientras carga no se pierde.
// `alHablar`: empezó a oírse una voz · `alProcesar`: ya no oye, está entendiendo.
export function escucharLocal({ frases, alHablar, alProcesar, alTerminar, alFallar }) {
  const ctx = new (Audio())()
  ctx.resume?.()?.catch(() => {})
  const hz = ctx.sampleRate, oido = crearOido()
  const grabado = [] // solo en memoria, hasta entender la pregunta
  let pista = null, nodo = null, tr = null, micAbierto = true, acabado = false, tope = null
  let hablo = false, silencio = 0, sinPalabras = 0

  const cerrarMicrofono = () => {
    if (!micAbierto) return
    micAbierto = false
    clearTimeout(tope)
    if (nodo) { nodo.onaudioprocess = null; nodo.disconnect() }
    pista?.getTracks().forEach(t => t.stop())
    // Sin esto el iPhone deja la respuesta sonando bajito por el auricular
    ctx.close?.()?.catch(() => {}).finally(() => { if (navigator.audioSession) navigator.audioSession.type = 'auto' })
  }
  const fallar = (codigo) => { if (acabado) return; acabado = true; cerrarMicrofono(); tr?.soltar(); alFallar(codigo) }

  const motorListo = Promise.all([cargarModelo(), frases]).then(([m, lista]) => {
    if (acabado) return m
    tr = transcriptor(m, hz, lista?.length ? lista : null, () => { hablo = true; silencio = 0; sinPalabras = 0 })
    grabado.forEach(tr.dar)
    return m
  })
  motorListo.catch(e => fallar(codigoDe(e)))

  const terminar = async () => {
    if (!micAbierto || acabado) return
    cerrarMicrofono()
    alProcesar?.()
    try {
      const m = await motorListo
      if (acabado) return
      let r = await tr.terminar()
      tr = null
      if (acabado) return
      if (hablo && !esSegura(r)) {
        // Dudó: se vuelve a oír la grabación con todo el vocabulario
        const libre = transcriptor(m, hz, null)
        tr = libre
        grabado.forEach(libre.dar)
        const otra = await libre.terminar()
        tr = null
        if (otra.texto) r = otra
      }
      if (acabado) return
      acabado = true
      const dicho = arreglarDictado(limpio(r.texto))
      if (dicho) alTerminar(dicho)
      else alFallar('no-speech')
    } catch (e) { fallar(codigoDe(e)) }
  }

  const alSonar = (e) => {
    const trozo = new Float32Array(e.inputBuffer.getChannelData(0))
    grabado.push(trozo)
    tr?.dar(trozo)
    // El tiempo se mide en audio, no en reloj: si el teléfono se atrasa no corta
    const ms = (trozo.length / hz) * 1000
    if (oido(trozo)) { if (!hablo) alHablar?.(); hablo = true; silencio = 0 } else silencio += ms
    sinPalabras += ms
    if (silencio >= (hablo ? PAUSA_MS : SIN_VOZ_MS) || (hablo && tr && sinPalabras >= SOLO_RUIDO_MS)) terminar()
  }
  navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } }).then((s) => {
    if (!micAbierto) { s.getTracks().forEach(t => t.stop()); return }
    pista = s
    s.getTracks().forEach(t => t.addEventListener('ended', terminar)) // una llamada lo quitó
    const origen = ctx.createMediaStreamSource(s)
    nodo = ctx.createScriptProcessor(4096, 1, 1)
    nodo.onaudioprocess = alSonar
    origen.connect(nodo)
    nodo.connect(ctx.destination) // sin destino no recibe audio; no suena nada
    tope = setTimeout(terminar, MAXIMO_MS)
  }).catch(e => fallar(codigoDe(e)))

  return { terminar, cancelar: () => { if (acabado) return; acabado = true; cerrarMicrofono(); tr?.soltar() } }
}
