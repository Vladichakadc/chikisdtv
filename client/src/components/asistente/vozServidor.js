// La voz mexicana de Chiki, que se genera en nuestro servidor (server/voz).
// Suena igual en todos los equipos y no manda nombres ni deudas a nadie más.
// Si no está o falla, voz.js sigue con la voz del equipo.
import api from '../../config/api'

const RUTA = '/admin/asistente/voz'
const MAX_JUNTAS = 180 // letras: frases cortas juntas suenan más seguidas
const MAX_PEDIDO = 400 // igual que server/voz/index.js
const ESPERA_MS = 15000
// Un instante de silencio: abre el permiso del iPhone dentro del toque
const SILENCIO = 'data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAIlYAAESsAAACABAAZGF0YQIAAAAAAA=='

let lista = false, consulta = null, audio = null, corte = null, detener = null

export const disponible = () => lista
export const consultando = () => (lista ? null : consulta)
export function consultar() {
  if (lista) return Promise.resolve(true)
  consulta ??= api.get(RUTA, { silent: true, timeout: 5000 })
    .then(r => { lista = r.data?.lista === true }, () => { lista = false })
    .then(() => { consulta = null; return lista })
  return consulta
}

const puedeSonar = () => typeof Audio !== 'undefined'
let abierto = false
export function prepararAudio() {
  if (abierto || !puedeSonar()) return
  abierto = true
  audio ??= new Audio()
  audio.src = SILENCIO
  audio.play()?.catch?.(() => { abierto = false })
}

// La primera va sola, para empezar pronto; las demás se juntan
export function agrupar(frases) {
  const cortas = frases.flatMap(f => (f.length <= MAX_PEDIDO ? [f] : f.match(new RegExp(`.{1,${MAX_PEDIDO}}(?:\\s|$)|\\S{${MAX_PEDIDO}}`, 'g')).map(x => x.trim())))
  return cortas.reduce((g, f, i) => {
    if (i > 1 && g.at(-1).length + f.length < MAX_JUNTAS) g[g.length - 1] += ` ${f}`
    else g.push(f)
    return g
  }, [])
}

export function callarServidor() {
  corte?.abort()
  corte = null
  detener?.()
  detener = null
}

const tocar = (blob) => new Promise((si, no) => {
  const url = URL.createObjectURL(blob)
  audio ??= new Audio()
  const fin = (fn, x) => { audio.onended = null; audio.onerror = null; detener = null; URL.revokeObjectURL(url); fn(x) }
  audio.onended = () => fin(si)
  audio.onerror = () => fin(no, new Error('no sonó'))
  detener = () => { audio.pause(); fin(si) }
  audio.src = url
  audio.play()?.catch?.(e => { if (audio.onerror) fin(no, e) })
})

// alFallar recibe lo que faltó por leer
export async function decirServidor(frases, { alTerminar, alFallar }) {
  callarServidor()
  const mio = new AbortController(), grupos = agrupar(frases)
  corte = mio
  const pedir = (i) => {
    const p = api.post(RUTA, { texto: grupos[i] }, { responseType: 'blob', silent: true, timeout: ESPERA_MS, signal: mio.signal }).then(r => r.data)
    p.catch(() => {}) // se revisa al llegar su turno
    return p
  }
  let i = 0
  try {
    // Mientras suena una se pide la siguiente, para que no haya silencios
    for (let sigue = pedir(0); i < grupos.length; i++) {
      const blob = await sigue
      if (mio.signal.aborted) return
      if (i + 1 < grupos.length) sigue = pedir(i + 1)
      await tocar(blob)
      if (mio.signal.aborted) return
    }
    alTerminar()
  } catch {
    if (mio.signal.aborted) return
    lista = false // se vuelve a preguntar la próxima vez
    alFallar(grupos.slice(i))
  }
}
