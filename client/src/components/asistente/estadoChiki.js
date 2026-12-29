// Qué cara pone Chiki. Sale de lo que de verdad pasa y de lo que respondió:
// nunca celebra una mala noticia ni finge que hace algo.
const URGENTES = new Set(['vencidas', 'deudas', 'fallas_abiertas', 'riesgo'])
const AMABLES = new Set(['saludo', 'gracias'])

// `saludando` (recién abierto) y `dormido` solo cuentan si no pasa nada más
export function estadoChiki({ oyendo, ocupado, sonando, ultimo, saludando, dormido }) {
  if (oyendo && oyendo !== 'entendiendo') return 'oye'
  if (oyendo === 'entendiendo' || ocupado) return 'piensa'
  if (sonando === 0) return 'baila' // se está presentando
  if (sonando != null) return 'habla'
  if (dormido) return 'duerme'
  if (saludando) return 'baila'
  if (!ultimo || ultimo.de !== 'bot') return 'reposo'
  if (ultimo.error || ultimo.grave || (URGENTES.has(ultimo.intencion) && ultimo.filas?.length > 0)) return 'alerta'
  if (ultimo.intencion === 'baila') return 'baila'
  return ultimo.hecho || AMABLES.has(ultimo.intencion) ? 'bien' : 'reposo'
}

export const LEYENDA = { reposo: 'Tócame y pregúntame', oye: 'Te escucho. Tócame al terminar', piensa: 'Estoy buscando…', habla: 'Te leo la respuesta', bien: 'Tócame y pregúntame', alerta: 'Tócame y pregúntame', saluda: 'Tócame y pregúntame', baila: 'Tócame y pregúntame', duerme: 'Tócame para despertarme' }

const CLAVE = 'chikisdtv:chiki'
export const chikiVisible = () => { try { return localStorage.getItem(CLAVE) !== 'no' } catch { return true } }
export const guardarChiki = (v) => { try { localStorage.setItem(CLAVE, v ? 'si' : 'no') } catch { /* sin almacenamiento: vale solo por ahora */ } }
