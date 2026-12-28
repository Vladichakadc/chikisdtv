// Micrófono para los navegadores sin dictado propio (Chrome en iPhone, Firefox).
// Vosk (Apache 2.0) convierte la voz en texto DENTRO del equipo: el audio no se
// guarda ni sale de aquí. El modelo pesa 40 MB, se descarga una vez y queda en
// el navegador. `frases` (GET /asistente/vocabulario) le enseña las palabras del
// negocio y los nombres de los clientes: sin ellas se equivoca mucho más.
import { arreglarDictado } from './microfono'

const MODELO = '/voz/vosk-model-small-es-0.42.tar.gz'
const CLAVE = 'chikisdtv:asistente-modelo-voz'
const PAUSA_MS = 1500   // terminó de hablar
const SIN_VOZ_MS = 8000 // tocó y no dijo nada
const MAXIMO_MS = 20000
const CIERRE_MS = 3000  // espera del texto final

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

// Mismo trato que escuchar() de microfono.js. Se llama dentro del toque: el
// iPhone exige abrir el audio ahí. Lo que se diga mientras carga no se pierde.
export function escucharLocal({ frases, alOir, alTerminar, alFallar }) {
  const ctx = new (Audio())()
  ctx.resume?.()?.catch(() => {})
  let pista = null, nodo = null, rec = null, cerrado = false, cerrando = false, yaDijo = false, parcial = ''
  let espera = []
  const relojes = {}
  const programar = (k, fn, ms) => { clearTimeout(relojes[k]); relojes[k] = setTimeout(fn, ms) }
  const soltar = () => {
    cerrado = true
    Object.values(relojes).forEach(clearTimeout)
    if (nodo) { nodo.onaudioprocess = null; nodo.disconnect() }
    pista?.getTracks().forEach(t => t.stop())
    rec?.remove()
    espera = []
    // Sin esto el iPhone deja la respuesta sonando bajito por el auricular
    ctx.close?.().catch(() => {}).finally(() => { if (navigator.audioSession) navigator.audioSession.type = 'auto' })
  }
  const acabar = (texto) => {
    if (cerrado) return
    soltar()
    const dicho = arreglarDictado(limpio(texto))
    if (dicho) alTerminar(dicho)
    else alFallar('no-speech')
  }
  const terminar = () => {
    if (cerrado || cerrando) return
    if (!rec) { yaDijo = true; return } // sigue cargando: se cierra al estar listo
    cerrando = true
    rec.retrieveFinalResult()
    programar('cierre', () => acabar(parcial), CIERRE_MS)
  }
  const fallo = (e) => { if (!cerrado) { soltar(); alFallar(codigoDe(e)) } }

  const abrirMicrofono = async () => {
    const s = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } })
    if (cerrado) { s.getTracks().forEach(t => t.stop()); return }
    pista = s
    const origen = ctx.createMediaStreamSource(s)
    nodo = ctx.createScriptProcessor(4096, 1, 1)
    nodo.onaudioprocess = (e) => {
      const trozo = new Float32Array(e.inputBuffer.getChannelData(0))
      if (rec) rec.acceptWaveformFloat(trozo, ctx.sampleRate)
      else espera.push(trozo)
    }
    origen.connect(nodo)
    nodo.connect(ctx.destination) // sin destino no recibe audio; no suena nada
    programar('tope', terminar, MAXIMO_MS)
  }
  const prepararMotor = async () => {
    const [m, lista] = await Promise.all([cargarModelo(), frases])
    if (cerrado) return
    const r = lista?.length ? new m.KaldiRecognizer(ctx.sampleRate, JSON.stringify([...lista, '[unk]'])) : new m.KaldiRecognizer(ctx.sampleRate)
    r.on('partialresult', (x) => {
      const t = limpio(x.result.partial)
      if (!t || cerrando || t === parcial) return
      parcial = t
      clearTimeout(relojes.sinVoz)
      alOir(arreglarDictado(t))
      programar('pausa', terminar, PAUSA_MS)
    })
    r.on('result', (x) => { if (limpio(x.result.text)) acabar(x.result.text); else if (cerrando) acabar(parcial) })
    espera.forEach(trozo => r.acceptWaveformFloat(trozo, ctx.sampleRate))
    espera = []
    rec = r
    if (yaDijo) terminar()
    else programar('sinVoz', terminar, SIN_VOZ_MS)
  }
  Promise.all([abrirMicrofono(), prepararMotor()]).catch(fallo)
  return { terminar, cancelar: () => { if (!cerrado) soltar() } }
}
