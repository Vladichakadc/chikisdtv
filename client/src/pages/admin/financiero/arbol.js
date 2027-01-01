// Lecturas del árbol «¿Por qué cambió el ingreso?» (GET /admin/dashboard-bi/arbol-ingresos)
import { fmtPesos, fmtPct, nombreMes } from '../pagos/lecturas'

export const PERIODOS = [['mes', 'Este mes'], ['cerrado', 'Mes pasado'], ['tres', '3 meses'], ['doce', '12 meses']]
export const conSigno = (v) => `${v > 0 ? '+' : ''}${fmtPesos(v)}`

// «enero 2027, hasta el día 1» · «feb 2026 a ene 2027, hasta el día 1»
export function textoRango({ desde, hasta, corte }) {
  const meses = desde === hasta ? nombreMes(hasta) : `${nombreMes(desde, { corto: true })} a ${nombreMes(hasta, { corto: true })}`
  return corte < 31 ? `${meses}, hasta el día ${corte}` : meses
}

export function lecturaArbol({ niveles, causa, rangos }) {
  const n = niveles.at(-1), de = niveles.length === 1 ? 'El ingreso' : `En ${n.valor}, el ingreso`
  if (!n.antes && !n.ahora) return { titulo: 'No hay ingresos en estos períodos', detalle: null }
  const comparado = `${fmtPesos(n.ahora)} (${textoRango(rangos.ahora)}) contra ${fmtPesos(n.antes)} (${textoRango(rangos.antes)}).`
  if (!n.cambio) return { titulo: `${de} quedó igual`, detalle: comparado }
  const pct = n.antes > 0 ? `, ${fmtPct(Math.abs((n.cambio / n.antes) * 100), 1)}` : ''
  // Solo se explica con la parte que empuja en el mismo sentido del cambio
  const mayor = causa && (Math.abs(causa.porPagos) >= Math.abs(causa.porValor)
    ? `Pesó más la cantidad de pagos: de ${n.pagosAntes} a ${n.pagosAhora}.` : `Pesó más el valor de cada pago: de ${fmtPesos(n.antes / n.pagosAntes)} a ${fmtPesos(n.ahora / n.pagosAhora)}.`)
  return { titulo: `${de} ${n.cambio > 0 ? 'subió' : 'bajó'} ${fmtPesos(Math.abs(n.cambio))}${pct}`, detalle: [comparado, mayor].filter(Boolean).join(' ') }
}

// Al abrir un grupo, el dato que más separa: el de la diferencia más grande
export function siguienteDimension(dimensiones, actual) {
  if (dimensiones.some(d => d.clave === actual)) return actual
  const utiles = dimensiones.filter(d => d.grupos.length > 1 && d.clave !== 'persona')
  const peso = (d) => Math.max(0, ...d.grupos.map(g => Math.abs(g.cambio)))
  return (utiles.length ? utiles.reduce((a, d) => (peso(d) > peso(a) ? d : a)) : dimensiones.at(-1))?.clave || null
}
