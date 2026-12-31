// Lógica pura de "Tareas de hoy" (Dashboard): textos y mensaje de cobro.
// La lista, el orden y lo pendiente los decide el servidor (tareasDiarias.js).
import { formatCurrency } from '../../../utils/excelUtils'
import { ICONO_CHIKI, MARCA_CLIENTE, PAGO_NEQUI, PAGO_LLAVE } from '../../../config/negocio'

export const TIPOS = {
  llamar:   { titulo: 'Ya vencieron', filtro: 'Vencidos' },
  recordar: { titulo: 'Por vencer', filtro: 'Por vencer' },
  cobrar:   { titulo: 'Deben', filtro: 'Deudas' },
}

export const PRIORIDADES = {
  1: { titulo: 'Primero', detalle: 'vencen hoy o mañana, vencieron esta semana o deben hace 30 días o más' },
  2: { titulo: 'Después', detalle: 'aún hay tiempo, pero conviene escribirles hoy' },
  3: { titulo: 'Si queda tiempo', detalle: 'vencen en más de 3 días o vencieron hace más de un mes' },
}

const dias = (n) => `${n} día${n === 1 ? '' : 's'}`
export const usd = (n) => `US$${Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 })}`

// "$20.000 + US$12,5" — cada moneda por separado, nunca convertidas ni sumadas
export function montoDeuda(cop, dolares) {
  return [Number(cop) > 0 ? formatCurrency(cop) : null, Number(dolares) > 0 ? usd(dolares) : null].filter(Boolean).join(' + ')
}

export function textoMotivo(m) {
  if (m.tipo === 'cobrar') {
    const monto = montoDeuda(m.montoDebe, m.montoDebeUSD)
    const cuando = m.dias == null ? 'sin fecha registrada' : m.dias <= 0 ? 'desde hoy' : `desde hace ${dias(m.dias)}`
    return `Debe ${monto || '(sin monto registrado)'}, ${cuando}`
  }
  if (m.dias < 0) return `Venció hace ${dias(-m.dias)}${m.dias < -30 ? ': decide si lo das de baja' : ''}`
  if (m.dias === 0) return 'Vence hoy'
  if (m.dias === 1) return 'Vence mañana'
  return `Vence en ${dias(m.dias)}`
}

// `tipos` vacío = todas
export const filtrarTareas = (tareas, tipos) => (tipos.length ? tareas.filter(t => t.motivos.some(m => tipos.includes(m.tipo))) : tareas)

export const deRenovacion = (t) => t.motivos.filter(m => m.tipo !== 'cobrar')
export const deDeuda = (t) => t.motivos.filter(m => m.tipo === 'cobrar')

const fechaLarga = (f) => {
  const m = String(f || '').match(/^(\d{4})-(\d{2})-(\d{2})/)
  return m ? new Date(+m[1], +m[2] - 1, +m[3]).toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' }) : null
}

// Un solo mensaje por cliente, con el total de lo que debe en cada moneda
export function mensajeCobro(tarea) {
  const deudas = deDeuda(tarea)
  const monto = montoDeuda(
    deudas.reduce((s, m) => s + (Number(m.montoDebe) || 0), 0),
    deudas.reduce((s, m) => s + (Number(m.montoDebeUSD) || 0), 0),
  )
  const fechas = deudas.map(m => m.debeDesde)
  // Con varias deudas solo se menciona la fecha si es la misma en todas
  const desde = fechas.every(f => f && f === fechas[0]) ? fechaLarga(fechas[0]) : null
  const nombre = String(deudas[0]?.nombre || '').trim()
  return [
    `¡Hola${nombre ? `, ${nombre}` : ''}! ${ICONO_CHIKI} ¿Cómo estás?`,
    `Te escribo porque tienes un saldo pendiente${monto ? ` de *${monto}*` : ''} con ${MARCA_CLIENTE}${desde ? ` desde el ${desde}` : ''}.`,
    `Puedes ponerte al día por:\n📲 Nequi: ${PAGO_NEQUI}\n🔑 Llave: ${PAGO_LLAVE}`,
    'Me envías el pantallazo del pago y lo dejo registrado. Si ya pagaste, cuéntame y lo reviso. ¡Gracias! 🙏',
  ].join('\n\n')
}

// Contactos que se registran al marcar la tarea como hecha
export const contactosDe = (motivos, canal) => motivos.map(m => (m.tipo === 'cobrar'
  ? { idPantalla: m.idPantalla, tipo: 'cobro', canal }
  : { idPantalla: m.idPantalla, tipo: 'renovacion', canal, etapa: m.etapa }))

export const CANAL = { whatsapp: 'por WhatsApp', copiado: 'mensaje copiado', manual: 'marcada a mano' }
