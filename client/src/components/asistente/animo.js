// El ánimo de Chiki (sin React, para probarlo): le da hambre a la hora de comer,
// sueño de noche y se cansa si llevan mucho rato trabajando. Es actuado, con la
// hora del equipo y el tiempo de uso; nunca cambia lo que responde.
const MINUTO = 60000
const COMIDAS = [
  { clave: 'desayuno', desde: 7, hasta: 8.5, pregunta: '¿Ya desayunaste?' },
  { clave: 'almuerzo', desde: 12, hasta: 14, pregunta: '¿Ya almorzaste?' },
  { clave: 'cena', desde: 19, hasta: 20.5, pregunta: '¿Ya comiste?' },
]
export const CANSA_MIN = 90, PAUSA_MS = 10 * MINUTO
const hora = (f) => f.getHours() + f.getMinutes() / 60
const dia = (f) => f.toLocaleDateString('en-CA')
export const comidaDe = (f) => COMIDAS.find(c => hora(f) >= c.desde && hora(f) < c.hasta) || null
export const esNoche = (f) => hora(f) >= 22 || hora(f) < 5

// `comio`: la última comida que le dieron. `minutos`: rato seguido de trabajo
export function animoDe({ ahora = new Date(), minutos = 0, comio } = {}) {
  if (esNoche(ahora)) return 'sueno'
  const c = comidaDe(ahora)
  if (c && comio !== `${dia(ahora)}_${c.clave}`) return 'hambre'
  return minutos >= CANSA_MIN ? 'cansado' : 'normal'
}

// Qué hace cuando llega a donde iba. Repite varias veces lo más probable
const HACE = {
  hambre: ['hambre', 'piensa', 'hambre', 'cafe', 'triste'],
  sueno: ['bosteza', 'duerme', 'bosteza', 'cansado', 'lee'],
  cansado: ['cansado', 'estira', 'bosteza', 'cafe', 'cansado'],
}
// Dibujadas en herramientasChiki.jsx (animo.test.js comprueba que estén todas)
// De TI y de centro de operaciones (tiChiki.jsx)
export const TI = ['monitorea', 'consola', 'servidor', 'conecta', 'antena', 'atiende', 'tiquete', 'reinicia', 'respaldo', 'escudo']
// Dicen algo que tiene que ser cierto: no salen porque sí
export const CON_MOTIVO = ['sirena', 'resuelto']
export const OFICIOS = [...TI, 'martilla', 'aprieta', 'pinta', 'barre', 'busca', 'llama', 'cuenta', 'calcula', 'cafe', 'riega', 'escribe', 'lee', 'carga', 'toca', 'pesas', 'salta', 'escala']
export const SIENTE = ['enamorado', 'sorprendido', 'risa', 'orgulloso', 'triste', 'nervioso', 'curioso']
const RATOS = ['juega', 'piensa', 'baila', 'estira', 'escala', 'salta', 'risa', 'curioso']
// Según la página trabaja en algo parecido; los análisis se miran con lupa
const DE_PAGINA = [
  [/fallas/, ['monitorea', 'consola', 'atiende', 'tiquete', 'conecta', 'antena', 'reinicia', 'servidor']], [/password/, ['escudo']], [/analisis|retencion/, ['busca', 'calcula']], [/payments/, ['cuenta', 'calcula']], [/clients/, ['llama', 'escribe']],
  [/planificador|subscriptions/, ['escribe', 'llama']], [/devices|ventas-dispositivos/, ['carga', 'reinicia', 'conecta']], [/cuentas-padre/, ['servidor', 'monitorea', 'escudo']],
  [/costo-pantalla|recargas|gastos/, ['calcula', 'cuenta']], [/bajas/, ['llama', 'riega']], [/plans/, ['pinta', 'calcula']],
]
export const oficiosDe = (ruta = '') => DE_PAGINA.find(([re]) => re.test(ruta))?.[1] || ['escribe', 'busca']
// La mitad de las veces trabaja en lo de la página; el resto, cualquier cosa
export const actividad = (animo, anterior, ruta, azar = Math.random) => {
  const de = HACE[animo] || (azar() < 0.5 ? [...oficiosDe(ruta), 'consola'] : [...OFICIOS, ...RATOS]), l = de.filter(x => x !== anterior)
  return l[Math.floor(azar() * l.length)]
}
// Con qué cara recibe el puntero
export const alSaludar = (azar = Math.random) => ['saluda', 'enamorado', 'risa', 'sorprendido'][Math.floor(azar() * 4)]
// Cómo cuenta un dato: orgulloso si es bueno, nervioso si es un problema
export const caraDeDato = (c) => (c?.buena ? 'orgulloso' : /^hoy_fallas/.test(c?.clave) ? 'sirena' : /baja|falla|vencid|deud|riesgo/i.test(`${c?.clave} ${c?.texto}`) ? 'nervioso' : undefined)
const DURA = { duerme: 14000, juega: 6500, baila: 5200, escala: 9000, salta: 6000, reposo: 1500 }
export const cuantoDura = (que) => DURA[que] || (OFICIOS.includes(que) ? 7000 : 4000)
// Con sueño, hambre o cansancio camina más despacio
export const paso = (animo) => ({ sueno: 1.9, cansado: 1.7, hambre: 1.25 }[animo] || 1)
export const cosaDe = (que) => ({ juega: 'balon', come: 'plato' }[que])

// Lo que cuenta de cómo se siente: una vez por comida, por noche o por cansancio
export function sentir(animo, { ahora = new Date(), minutos = 0 } = {}) {
  if (animo === 'hambre') { const c = comidaDe(ahora); return { clave: `animo_${c.clave}`, tipo: 'animo', cara: 'hambre', texto: `Me dio hambre. ${c.pregunta}`, accion: 'comer', boton: 'Darle algo de comer' } }
  if (animo === 'sueno') return { clave: 'animo_sueno', tipo: 'animo', cara: 'bosteza', texto: 'Ya es tarde y me está dando sueño. Lo que falte lo vemos mañana.', accion: 'dormir', boton: 'Que se duerma' }
  if (animo === 'cansado') return { clave: `animo_cansado_${Math.floor(minutos / CANSA_MIN)}`, tipo: 'animo', cara: 'cansado', texto: `Llevamos ${minutos >= 120 ? `${Math.floor(minutos / 60)} horas` : 'hora y media'} trabajando seguido. ¿Hacemos una pausa?`, accion: 'descansar', boton: 'Que descanse' }
  return { clave: `animo_jugar_${hora(ahora) < 12 ? 'manana' : 'tarde'}`, tipo: 'animo', cara: 'juega', texto: 'Traje el balón. ¿Jugamos un momento?', accion: 'jugar', boton: 'Patear el balón' }
}

// El rato de trabajo se suma por minuto; una pausa larga lo descansa
const RATO = 'chikisdtv:chiki-rato', COMIO = 'chikisdtv:chiki-comio'
export function sumarRato(rato, { ahora, activo }) {
  if (!rato || ahora - rato.visto > PAUSA_MS) return { minutos: 0, visto: ahora }
  return activo ? { minutos: rato.minutos + 1, visto: ahora } : rato
}
export const leerRato = () => { try { return JSON.parse(sessionStorage.getItem(RATO)) } catch { return null } }
export const guardarRato = (r) => { try { sessionStorage.setItem(RATO, JSON.stringify(r)) } catch { /* no se cansa */ } }
export const leerComio = () => { try { return localStorage.getItem(COMIO) } catch { return null } }
export const guardarComio = (ahora = new Date()) => { const c = comidaDe(ahora); try { if (c) localStorage.setItem(COMIO, `${dia(ahora)}_${c.clave}`) } catch { /* le vuelve a dar hambre */ } }
