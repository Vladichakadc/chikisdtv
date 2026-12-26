// "¿Las ventas aceleran o frenan?": ingresos de licencias por mes cerrado.
// Compara sumas de tres meses en vez de promediar porcentajes: subir 100% y
// bajar 50% deja igual, pero el promedio de los dos daría +25%.
import { fmtPct, fmtPesos, nombreMes } from '../pagos/lecturas'

const suma = (l) => l.reduce((s, m) => s + m.ingresos, 0)
const cambio = (a, b) => (b > 0 ? Math.round(((a - b) / b) * 1000) / 10 : null)
const ESTABLE = 5 // menos de 5% de cambio es prácticamente igual

export function ritmoVentas(porMes = [], meses = 0) {
  const cerrados = porMes.filter(m => !m.parcial).map(m => ({ mes: m.key, ingresos: m.ingLicencias || 0 }))
  // Antes de la primera venta no hay dato: no es un mes en $0
  const inicio = cerrados.findIndex(m => m.ingresos > 0)
  const todos = inicio < 0 ? [] : cerrados.slice(inicio).map((m, i, l) => ({
    ...m,
    variacion: i ? cambio(m.ingresos, l[i - 1].ingresos) : null,
    media: i >= 2 ? Math.round(suma(l.slice(i - 2, i + 1)) / 3) : null,
  }))
  const serie = meses ? todos.slice(-meses) : todos
  const n = todos.length
  const tramo = (desde) => (n >= desde ? todos.slice(n - desde, n - desde + 3) : null)
  const ult = tramo(3), previos = tramo(6), anio = tramo(15)
  const contra = (l) => (ult && l ? { antes: suma(l), pct: cambio(suma(ult), suma(l)), desde: l[0].mes, hasta: l[2].mes } : null)
  const promedio = serie.length ? suma(serie) / serie.length : 0
  const reciente = contra(previos)
  return {
    serie, promedio: Math.round(promedio),
    ultimos: ult && { total: suma(ult), desde: ult[0].mes, hasta: ult[2].mes },
    reciente, anual: contra(anio), ultimoMes: todos.at(-1) || null,
    // Cuánto se aleja un mes cualquiera del promedio del período
    vaiven: serie.length >= 3 && promedio > 0 ? Math.round((serie.reduce((s, m) => s + Math.abs(m.ingresos - promedio), 0) / serie.length / promedio) * 100) : null,
    estado: reciente?.pct == null ? null : reciente.pct > ESTABLE ? 'aceleran' : reciente.pct < -ESTABLE ? 'frenan' : 'estables',
  }
}

export const nombreTramo = (t) => `${nombreMes(t.desde, { corto: true, conAnio: t.desde.slice(0, 4) !== t.hasta.slice(0, 4) })} a ${nombreMes(t.hasta, { corto: true })}`
const masMenos = (p) => (p === 0 ? 'lo mismo' : `${fmtPct(Math.abs(p), 1)} ${p > 0 ? 'más' : 'menos'}`)

export function leerRitmo(r) {
  if (!r.estado) return 'Hacen falta seis meses cerrados con ventas para saber si aceleran o frenan.'
  const titulo = { aceleran: 'Las ventas aceleran', frenan: 'Las ventas frenan', estables: 'Las ventas se mantienen' }[r.estado]
  let t = `**${titulo}**: de ${nombreTramo(r.ultimos)} entraron ${fmtPesos(r.ultimos.total)}, ${masMenos(r.reciente.pct)} que en los tres meses anteriores (${fmtPesos(r.reciente.antes)}).`
  if (r.anual?.pct != null) t += ` Frente a los mismos meses del año anterior es ${masMenos(r.anual.pct)}${r.anual.pct * r.reciente.pct < 0 ? ': la comparación con el año pasado descuenta los meses que siempre son altos o bajos' : ''}.`
  if (r.vaiven >= 25) t += ` Un mes se aleja en promedio ${r.vaiven}% de lo normal, así que un solo mes alto o bajo no marca tendencia.`
  return t
}
