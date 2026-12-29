// Cuándo camina Chiki, a dónde y cuándo comenta algo (sin React, para probarlo).
// Un asistente que interrumpe cansa: habla poco, nunca mientras escriben, no
// repite lo que ya dijo y, si le cierran el globo, espera el doble.
const MINUTO = 60000
export const PRIMERO_MS = 0.75 * MINUTO, CADA_MS = 3.5 * MINUTO, MAX_ESPERA_MS = 40 * MINUTO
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
export const descanso = (azar = Math.random) => 2500 + azar() * 5000
export const acotar = (x, min, max) => Math.min(Math.max(x, min), Math.max(min, max))

// Cada vez que lo cierran sin leer, espera el doble
export const espera = (cierres, primero) => (primero ? PRIMERO_MS : Math.min(MAX_ESPERA_MS, CADA_MS * 2 ** cierres))
// Cuánto falta para hablar. En una página que no ha comentado se adelanta, pero
// nunca apenas se abre ni pegado a lo último que dijo (`hablo`: cuándo fue)
export const AL_LLEGAR_MS = 9000, ENTRE_PAGINAS_MS = 1 * MINUTO
export function cuando({ hablo, cierres, paginaNueva, ahora = Date.now() }) {
  const falta = (ms) => (hablo ? hablo + ms - ahora : ms)
  const normal = Math.max(0, hablo ? falta(espera(cierres)) : PRIMERO_MS)
  return paginaNueva ? Math.min(Math.max(AL_LLEGAR_MS, hablo ? falta(ENTRE_PAGINAS_MS * 2 ** cierres) : 0), Math.max(normal, AL_LLEGAR_MS)) : normal
}

export function puedeHablar({ visible, escribiendo, ventana, ultimaTecla, ahora = Date.now() }) {
  return visible && !escribiendo && !ventana && ahora - (ultimaTecla || 0) > QUIETO_AL_ESCRIBIR_MS
}

const TIPOS = ['dato', 'animo', 'clima', 'tip', 'hora']
// Lo de la página abierta va primero. Lo demás va alternando de tema, y dentro de
// cada uno respeta el orden (lo urgente primero). `gustos`: lo que suelen cerrar
// sin leer solo sale si no queda otra cosa.
export function siguiente(lista, dichos, ultimoTipo, gustos = {}) {
  const todos = lista.filter(c => !dichos.includes(c.clave)), gusta = todos.filter(c => !aburre(gustos[c.tipo]))
  const libres = gusta.length ? gusta : todos
  if (!libres.length) return null
  // Hambre, sueño o cansancio no esperan turno; jugar sí
  const siente = ultimoTipo !== 'animo' && libres.find(c => c.tipo === 'animo' && c.accion !== 'jugar')
  if (siente) return siente
  const pagina = libres.find(c => c.tipo === 'pagina')
  if (pagina) return pagina
  const desde = TIPOS.indexOf(ultimoTipo) + 1
  for (let i = 0; i < TIPOS.length; i++) {
    const c = libres.find(x => x.tipo === TIPOS[(desde + i) % TIPOS.length])
    if (c) return c
  }
  return libres[0]
}

// Aprende qué temas interesan: abrir uno pesa más que cerrarlo. Solo cuenta por
// tema en este equipo, sin lo que dijo, y se olvida en dos semanas.
const GUSTOS = 'chikisdtv:chiki-gustos', OLVIDA_MS = 14 * 24 * 60 * MINUTO
export const aburre = (g) => !!g && (g.cerro || 0) - 2 * (g.abrio || 0) >= 3
export const leerGustos = (ahora = Date.now()) => { try { const g = JSON.parse(localStorage.getItem(GUSTOS)); return g && ahora - g.desde < OLVIDA_MS ? g.temas || {} : {} } catch { return {} } }
export function anotarGusto(tipo, que, ahora = Date.now()) {
  if (!tipo || tipo === 'saludo') return
  try {
    const temas = leerGustos(ahora), desde = Object.keys(temas).length ? JSON.parse(localStorage.getItem(GUSTOS)).desde : ahora
    localStorage.setItem(GUSTOS, JSON.stringify({ desde, temas: { ...temas, [tipo]: { ...temas[tipo], [que]: (temas[tipo]?.[que] || 0) + 1 } } }))
  } catch { /* sin almacenamiento: no aprende */ }
}

// Al soltarlo con impulso sigue derecho un poco. `v` en píxeles por milisegundo
export const lanzar = (x, v, min, max) => acotar(Math.round(x + Math.max(-3, Math.min(3, v || 0)) * 220), min, max)

const CIELO = { sol: 'gafas', lluvia: 'paraguas', tormenta: 'paraguas' }
export const cosaPara = (c) => ({ clima: CIELO[c?.cielo], hora: 'reloj', tip: 'bombillo', dato: 'tabla', pagina: 'tabla' }[c?.tipo])

// Lo dicho hoy en esta pestaña, y si pidió silencio por hoy
const DICHOS = 'chikisdtv:chiki-dichos', CALLADO = 'chikisdtv:chiki-callado', PASEA = 'chikisdtv:chiki-pasea'
const hoy = () => new Date().toLocaleDateString('en-CA')
export const leerDichos = () => { try { const d = JSON.parse(sessionStorage.getItem(DICHOS)); return d?.dia === hoy() && Array.isArray(d.l) ? d.l : [] } catch { return [] } }
export const guardarDicho = (clave) => { try { sessionStorage.setItem(DICHOS, JSON.stringify({ dia: hoy(), l: [...leerDichos(), clave] })) } catch { /* sin almacenamiento: puede repetir */ } }
export const calladoHoy = () => { try { return localStorage.getItem(CALLADO) === hoy() } catch { return false } }
export const callarHoy = () => { try { localStorage.setItem(CALLADO, hoy()) } catch { /* vale hasta recargar */ } }
// El equipo puede pedir menos movimiento ("Reducir movimiento"). Se respeta, pero
// así parece dañado: lo dice y pregunta, y solo se mueve si la persona acepta.
const MUEVE = 'chikisdtv:chiki-mueve'
export const leerMueve = () => { try { return localStorage.getItem(MUEVE) } catch { return null } }
export const pideMenos = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
export const quieto = () => pideMenos() && leerMueve() !== 'si'
// chiki.css mira la marca en <html>
export const marcarMueve = () => { if (typeof document !== 'undefined') document.documentElement.toggleAttribute('data-chiki-mueve', leerMueve() === 'si') }
export const guardarMueve = (v) => { try { localStorage.setItem(MUEVE, v ? 'si' : 'no') } catch { /* vuelve a preguntar */ } marcarMueve() }
// Por qué está quieto, si no se lo han contestado: 'equipo', 'pedido' o null
export const porQueQuieto = ({ reduce, mueve, camina }) => (mueve === 'no' ? null : reduce && mueve !== 'si' ? 'equipo' : !camina && mueve !== 'si' ? 'pedido' : null)

export const pasea = () => { try { return localStorage.getItem(PASEA) !== 'no' } catch { return true } }
export const guardarPasea = (v) => { try { localStorage.setItem(PASEA, v ? 'si' : 'no') } catch { /* vale hasta recargar */ } }
