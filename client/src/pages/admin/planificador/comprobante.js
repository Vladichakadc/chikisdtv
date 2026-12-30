// Reglas del comprobante de pago del Planificador: qué cuentas del cliente
// entran, cuánto suman y si es una renovación o una activación. Sin React ni
// red: se prueba en comprobante.test.js.
import { diasRestantesDe, mesesDelNombre, sumarMeses } from './renovacion'

export const TIPOS = {
  renovacion: { titulo: 'de renovación', periodo: 'de la renovación', corto: 'Renovación', fondo: 'linear-gradient(135deg,#f97316,#c2410c)', acento: '#c2410c', suave: '#fff7ed' },
  activacion: { titulo: 'de activación', periodo: 'de la activación', corto: 'Activación', fondo: 'linear-gradient(135deg,#10b981,#047857)', acento: '#047857', suave: '#ecfdf5' },
  cortesia:   { titulo: 'de cortesía', periodo: 'de la cortesía', corto: 'Cortesía', fondo: 'linear-gradient(135deg,#3b82f6,#1d4ed8)', acento: '#1d4ed8', suave: '#eff6ff' },
  pago:       { titulo: 'de pago', periodo: 'del servicio', corto: 'Pago', fondo: 'linear-gradient(135deg,#475569,#1e293b)', acento: '#334155', suave: '#f1f5f9' },
  // Sin ningún pago en Pagos: no es un comprobante, son los datos de su servicio
  servicio:   { titulo: 'de tu servicio', periodo: 'del servicio', corto: 'Sin pago', fondo: 'linear-gradient(135deg,#475569,#1e293b)', acento: '#334155', suave: '#f1f5f9' },
}

// Tipo de pago guardado en Pagos → tipo de comprobante ("Cambio de Plan" se
// registra como renovación)
export function tipoDePago(tipoPago) {
  const t = String(tipoPago || '').trim()
  if (/^activ/i.test(t)) return 'activacion'
  if (/^renov|^cambio de plan$/i.test(t)) return 'renovacion'
  if (/^cortes/i.test(t)) return 'cortesia'
  return 'pago'
}

// Cuentas del cliente para el comprobante. Sin Customer ID el servidor no puede
// buscar las demás: queda solo la pantalla abierta.
export function cuentasDe(row, { pantallasDetalle = [], pago = null } = {}) {
  const lista = pantallasDetalle.some(p => p.idPantalla === row.idPantalla) ? pantallasDetalle : [{
    idPantalla: row.idPantalla, nickname: row.nickname, cuentaId: row.cuentaId, cuenta: row.cuenta, pantallas: row.pantallas,
    inicioPlan: row.inicioReal || row.inicio, finPlan: row.duracionReal || row.finalizacion, dias: diasRestantesDe(row), debe: !!row.debe, pago,
  }, ...pantallasDetalle]
  return lista
    .map(p => ({ ...p, esta: p.idPantalla === row.idPantalla, tipo: conPago(p) ? tipoDePago(p.pago.tipoPago) : 'servicio', estado: estadoDe(p), vencida: p.dias != null && p.dias < 0 }))
    .sort((a, b) => b.esta - a.esta)
}

function estadoDe(p) {
  if (p.debe) return { clave: 'debe', texto: 'Debe', bg: '#fef3c7', color: '#92400e' }
  if (p.dias == null) return { clave: 'sin_fecha', texto: 'Sin fecha', bg: '#f1f5f9', color: '#475569' }
  if (p.dias < 0) return { clave: 'vencida', texto: 'Vencida', bg: '#fee2e2', color: '#991b1b' }
  if (p.dias === 0) return { clave: 'vigente', texto: 'Vence hoy', bg: '#fef3c7', color: '#92400e' }
  return { clave: 'vigente', texto: 'Vigente', bg: '#dcfce7', color: '#166534' }
}

// ── Textos para el cliente ───────────────────────────────────────────────────
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
const partes = (f) => String(f || '').match(/^(\d{4})-(\d{2})-(\d{2})/)?.slice(1).map(Number) || null

// '2026-10-11' → '11 oct 2026' (el mes en letras evita confundirlo con el día)
export function fechaClara(f) {
  const p = partes(f)
  return p ? `${p[2]} ${MESES[p[1] - 1]} ${p[0]}` : '—'
}

// Meses completos entre las dos fechas (±3 días por los finales de mes); null si no son exactos
export function mesesDeServicio(inicio, fin) {
  const a = partes(inicio), b = partes(fin)
  if (!a || !b) return null
  const n = (b[0] - a[0]) * 12 + b[1] - a[1]
  return n > 0 && Math.abs(b[2] - a[2]) <= 3 ? n : null
}

const nMeses = (n) => `${n} ${n === 1 ? 'mes' : 'meses'}`

// Nombre interno del plan → lo que entiende el cliente. "Retención 6 Meses + 1
// gratis" → "6 meses + 1 mes gratis". En Semestral y Anual el regalo solo se
// menciona si las fechas de la cuenta de verdad lo incluyen.
export function planParaCliente(tipoPlan, meses) {
  const t = String(tipoPlan || '').trim()
  const promo = t.match(/(\d+)\s*(?:meses|mes)?\s*\+\s*(\d+)/i)
  if (promo) return `${nMeses(Number(promo[1]))} + ${nMeses(Number(promo[2]))} gratis`
  if (/semestral/i.test(t)) return meses === 7 ? '6 meses + 1 mes gratis' : 'Semestral'
  if (/mensual/i.test(t)) return 'Mensual'
  if (/anual/i.test(t)) return meses === 14 ? '12 meses + 2 meses gratis' : 'Anual'
  return t.replace(/^(plan|retenci[oó]n)\s+/i, '') || 'Servicio de TV'
}

// Inicio y fin del servicio pagado. Si en el Planificador falta una de las dos
// fechas se calcula con los meses del plan (`calculada` la nombra, para que el
// admin la confirme); si faltan las dos, no se inventan.
export function periodoDe(cuenta) {
  const inicio = String(cuenta.inicioPlan || '').slice(0, 10) || null
  const fin = String(cuenta.finPlan || '').slice(0, 10) || null
  const meses = mesesDelNombre(cuenta.pago?.tipoPlan)
  if (!inicio && fin && meses) return { inicio: sumarMeses(fin, -meses), fin, calculada: 'inicio' }
  if (inicio && !fin && meses) return { inicio, fin: sumarMeses(inicio, meses), calculada: 'fin' }
  return { inicio, fin, calculada: null }
}

// "ayer", "hace 14 días"
export const haceDias = (dias) => (dias === -1 ? 'ayer' : `hace ${Math.abs(dias)} días`)

// Encabezado del aviso de vencimiento
export function encabezadoAviso(incluidas) {
  const fines = [...new Set(incluidas.map(c => c.periodo.fin).filter(Boolean))].sort()
  const n = incluidas.length
  if (n === 1) return { titulo: `Tu plan venció ${haceDias(incluidas[0].dias)}`, fecha: fechaClara(fines[0]) }
  if (fines.length === 1) return { titulo: `Tus ${n} planes vencieron ${haceDias(incluidas[0].dias)}`, fecha: fechaClara(fines[0]) }
  return { titulo: `Tienes ${n} planes vencidos`, fecha: fines.length ? `Desde el ${fechaClara(fines[0])}` : '' }
}

// Título y fecha cuando no hay pagos: sin valor, porque no se pagó nada que certificar
export function encabezadoServicio(incluidas) {
  const fines = [...new Set(incluidas.map(c => c.periodo.fin))]
  return { titulo: incluidas.length > 1 ? 'Datos de tus cuentas' : 'Datos de tu servicio', fecha: fines.length === 1 && fines[0] && !incluidas.some(c => c.vencida) ? `Vigente hasta el ${fechaClara(fines[0])}` : '' }
}

// Toda cuenta se puede incluir; sin pago registrado sale sin valor (cortesías, cuentas
// nuevas o clientes a los que solo se les envían los datos de acceso)
export const conPago = (c) => c.pago?.precioVenta != null

// Atajos de selección. "mismoDia": las que se pagaron junto con esta pantalla
export function atajos(cuentas) {
  const fecha = cuentas.find(c => c.esta)?.pago?.fecha || null
  const ids = (l) => l.map(c => c.idPantalla)
  const vencidas = cuentas.filter(c => c.vencida)
  const vigentes = cuentas.filter(c => c.estado.clave === 'vigente')
  return {
    todas: ids(cuentas),
    vigentes: ids(vigentes),
    vencidas: ids(vencidas),
    mismoDia: fecha ? ids(cuentas.filter(c => conPago(c) && c.pago.fecha === fecha)) : [],
    esta: ids(cuentas.filter(c => c.esta)),
    fecha,
  }
}

// Al abrir se incluyen todas las vigentes con pago y sin deuda, más la pantalla
// desde la que se abrió. Si esa pantalla está vencida el comprobante es un aviso
// de vencimiento: entran las vencidas del cliente y no las que están al día. Las
// cuentas sin pago solo entran solas si el cliente no tiene ningún pago.
export function seleccionInicial(cuentas) {
  const pagadas = cuentas.filter(conPago), a = atajos(pagadas.length ? pagadas : cuentas)
  return new Set([...a.esta, ...(cuentas.find(c => c.esta)?.vencida ? a.vencidas : a.vigentes)])
}

// Total, tipo y datos del comprobante. Si dos cuentas comparten la misma venta,
// el valor se suma una sola vez (`repetida` marca la segunda).
export function armarComprobante(cuentas, seleccion) {
  const vistas = new Set()
  const incluidas = cuentas.filter(c => seleccion.has(c.idPantalla)).map(c => {
    if (!conPago(c)) return { ...c, repetida: false, periodo: periodoDe(c) }
    const repetida = !!c.pago.idVM && vistas.has(c.pago.idVM)
    if (c.pago.idVM) vistas.add(c.pago.idVM)
    return { ...c, repetida, periodo: periodoDe(c) }
  })
  const pagadas = incluidas.filter(conPago), tipos = [...new Set(pagadas.map(c => c.tipo))]
  const sinPago = !(incluidas.length ? incluidas : cuentas).some(conPago)
  const fechas = [...new Set(pagadas.map(c => c.pago.fecha).filter(Boolean))].sort()
  return {
    incluidas,
    aviso: incluidas.length > 0 && incluidas.every(c => c.vencida),
    sinPago,
    tipo: sinPago ? 'servicio' : tipos.length === 1 ? tipos[0] : 'pago',
    mixto: tipos.length > 1,
    total: pagadas.reduce((s, c) => s + (c.repetida ? 0 : Number(c.pago.precioVenta) || 0), 0),
    pantallas: incluidas.reduce((s, c) => s + (Number(c.pantallas) || 1), 0),
    fechas,
    medios: [...new Set(pagadas.map(c => c.pago.medioPago).filter(Boolean))],
  }
}
