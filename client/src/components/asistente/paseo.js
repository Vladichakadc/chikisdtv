// Cuándo camina Chiki, a dónde y cuándo comenta algo (sin React, para probarlo).
// Un asistente que interrumpe cansa: habla poco, nunca mientras escriben, no
// repite lo que ya dijo y, si le cierran el globo, espera el doble.
const MINUTO = 60000
export const PRIMERO_MS = 1.2 * MINUTO, CADA_MS = 5 * MINUTO, MAX_ESPERA_MS = 40 * MINUTO
export const REINTENTO_MS = 15000, QUIETO_AL_ESCRIBIR_MS = 8000, SUENO_MS = 4 * MINUTO
const PASO_MINIMO = 110, VELOCIDAD = 62 // píxeles por segundo

// Un punto del piso lejos de donde está, para que se note que va a algún lado
export function destino(x, min, max, azar = Math.random) {
  if (max - min < PASO_MINIMO) return null
  const izq = x - PASO_MINIMO - min, der = max - (x + PASO_MINIMO)
  if (izq <= 0 && der <= 0) return x - min > max - x ? min : max
  const total = Math.max(0, izq) + Math.max(0, der), k = azar() * total
  return Math.round(k < Math.max(0, izq) ? min + k : x + PASO_MINIMO + (k - Math.max(0, izq)))
}
export const duracion = (a, b) => Math.round((Math.abs(b - a) / VELOCIDAD) * 1000)
export const descanso = (azar = Math.random) => 9000 + azar() * 16000
export const acotar = (x, min, max) => Math.min(Math.max(x, min), Math.max(min, max))

// Cada vez que lo cierran sin leer, espera el doble
export const espera = (cierres, primero) => (primero ? PRIMERO_MS : Math.min(MAX_ESPERA_MS, CADA_MS * 2 ** cierres))

export function puedeHablar({ visible, escribiendo, ventana, ultimaTecla, ahora = Date.now() }) {
  return visible && !escribiendo && !ventana && ahora - (ultimaTecla || 0) > QUIETO_AL_ESCRIBIR_MS
}

const TIPOS = ['dato', 'clima', 'tip', 'hora']
// Va alternando de tema; dentro de cada uno respeta el orden (lo urgente primero)
export function siguiente(lista, dichos, ultimoTipo) {
  const libres = lista.filter(c => !dichos.includes(c.clave))
  if (!libres.length) return null
  const desde = TIPOS.indexOf(ultimoTipo) + 1
  for (let i = 0; i < TIPOS.length; i++) {
    const c = libres.find(x => x.tipo === TIPOS[(desde + i) % TIPOS.length])
    if (c) return c
  }
  return libres[0]
}

const CIELO = { sol: 'gafas', lluvia: 'paraguas', tormenta: 'paraguas' }
export const cosaPara = (c) => ({ clima: CIELO[c?.cielo], hora: 'reloj', tip: 'bombillo', dato: 'tabla' }[c?.tipo])

// Lo dicho hoy en esta pestaña, y si pidió silencio por hoy
const DICHOS = 'chikisdtv:chiki-dichos', CALLADO = 'chikisdtv:chiki-callado', PASEA = 'chikisdtv:chiki-pasea'
const hoy = () => new Date().toLocaleDateString('en-CA')
export const leerDichos = () => { try { const d = JSON.parse(sessionStorage.getItem(DICHOS)); return d?.dia === hoy() && Array.isArray(d.l) ? d.l : [] } catch { return [] } }
export const guardarDicho = (clave) => { try { sessionStorage.setItem(DICHOS, JSON.stringify({ dia: hoy(), l: [...leerDichos(), clave] })) } catch { /* sin almacenamiento: puede repetir */ } }
export const calladoHoy = () => { try { return localStorage.getItem(CALLADO) === hoy() } catch { return false } }
export const callarHoy = () => { try { localStorage.setItem(CALLADO, hoy()) } catch { /* vale hasta recargar */ } }
export const pasea = () => { try { return localStorage.getItem(PASEA) !== 'no' } catch { return true } }
export const guardarPasea = (v) => { try { localStorage.setItem(PASEA, v ? 'si' : 'no') } catch { /* vale hasta recargar */ } }
