// Qué cara pone Chiki. Sale de lo que de verdad pasa y de lo que respondió:
// nunca celebra una mala noticia ni finge que hace algo.
const URGENTES = new Set(['vencidas', 'deudas', 'fallas_abiertas'])
const AMABLES = new Set(['saludo', 'gracias'])

export function estadoChiki({ oyendo, ocupado, sonando, ultimo }) {
  if (oyendo && oyendo !== 'entendiendo') return 'oye'
  if (oyendo === 'entendiendo' || ocupado) return 'piensa'
  if (sonando != null) return 'habla'
  if (!ultimo || ultimo.de !== 'bot') return 'reposo'
  if (ultimo.error || (URGENTES.has(ultimo.intencion) && ultimo.filas?.length > 0)) return 'alerta'
  return ultimo.hecho || AMABLES.has(ultimo.intencion) ? 'bien' : 'reposo'
}

export const LEYENDA = { reposo: 'Tócame y pregúntame', oye: 'Te escucho. Tócame al terminar', piensa: 'Estoy buscando…', habla: 'Te leo la respuesta', bien: 'Tócame y pregúntame', alerta: 'Tócame y pregúntame' }

const CLAVE = 'chikisdtv:chiki'
export const chikiVisible = () => { try { return localStorage.getItem(CLAVE) !== 'no' } catch { return true } }
export const guardarChiki = (v) => { try { localStorage.setItem(CLAVE, v ? 'si' : 'no') } catch { /* sin almacenamiento: vale solo por ahora */ } }
