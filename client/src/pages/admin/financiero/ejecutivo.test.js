import { test } from 'vitest'
import assert from 'node:assert/strict'
import { clientes, doceMeses, estadoResultados, lecturaPuente, mesesHastaHoy, puenteGanancia, titularEjecutivo } from './ejecutivo.js'

const HOY = new Date(2026, 5, 15)
const fila = (mes, x = {}) => {
  const m = { ingLicencias: 100, ingEquipos: 0, recargas: 40, impuesto: 0, costoEquipos: 0, mrr: 50, ...x }
  const ingresos = m.ingLicencias + m.ingEquipos, costos = m.recargas + m.impuesto + m.costoEquipos
  return { mes, anio: mes.slice(0, 4), ...m, ingresos, costos, ganancia: ingresos - costos }
}
const serie = (desde, n, x) => Array.from({ length: n }, (_, i) => { const t = desde + i; return fila(`${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`, x) })
const JUN24 = 2024 * 12 + 5

test('el mes en curso entra hasta hoy y los huecos cuentan como mes en $0', () => {
  const m = mesesHastaHoy([fila('2026-03'), fila('2026-05'), fila('2026-06')], HOY)
  assert.deepEqual(m.map(x => [x.mes, x.ingresos]), [['2026-03', 100], ['2026-04', 0], ['2026-05', 100], ['2026-06', 100]])
  const mitad = { ...fila('2026-05'), alDia: { ingLicencias: 30, ingresos: 30 } }
  assert.deepEqual(mesesHastaHoy([mitad, fila('2026-06', { ingLicencias: 20 })], HOY).map(x => x.ingresos), [30, 90]) // 20 de junio + 70 que faltaban de mayo
})
test('compara los 12 meses hasta hoy con los 12 anteriores, solo si existen', () => {
  const d = doceMeses([...serie(JUN24, 12), ...serie(JUN24 + 12, 12, { ingLicencias: 150 }), fila('2026-06', { ingLicencias: 150 })], HOY)
  assert.equal(d.actual.ingresos, 1800)
  assert.equal(d.antes.ingresos, 1250) // junio de 2025 ya era de 150
  assert.equal(d.movil.length, 14)
  assert.equal(d.movil.at(-1).ingresos, 1800)
  assert.equal(doceMeses(serie(JUN24 + 2, 22), HOY).antes, null)
})
test('el puente suma exactamente la diferencia y un costo que sube resta', () => {
  const p = puenteGanancia(doceMeses([...serie(JUN24, 12), ...serie(JUN24 + 12, 13, { ingLicencias: 120, recargas: 70, ingEquipos: 10, costoEquipos: 5 })], HOY))
  assert.equal(p.at(-2).tramo[1], p.at(-1).efecto)
  assert.equal(p.find(x => x.campo === 'recargas').efecto, -330)
  assert.equal(p.some(x => x.campo === 'impuesto'), false)
  assert.equal(lecturaPuente(p), 'Lo que más movió la ganancia fue **el costo de las recargas**: subió **$330**, y eso resta ganancia.')
})
test('abandono ponderado por los clientes de cada mes', () => {
  const mov = Array.from({ length: 13 }, (_, i) => ({ mes: `m${i}`, llegan: 3, seVan: 2, conServicio: 100 + i }))
  const c = clientes(mov)
  assert.equal(c.llegan, 36); assert.equal(c.seVan, 24)
  assert.equal(c.abandono, Math.round((24 / mov.slice(0, 12).reduce((s, m) => s + m.conServicio, 0)) * 1000) / 10)
  assert.equal(clientes([]), null)
  assert.equal(clientes(mov.slice(0, 1)).abandono, null)
})
test('estado de resultados: tres años y los 12 meses; el titular no inventa comparación', () => {
  const porMes = serie(JUN24 + 6, 18)
  const e = estadoResultados(porMes, [{ anio: '2024' }, { anio: '2025' }, { anio: '2026', parcial: true }], HOY)
  assert.deepEqual(e.map(x => x.titulo), ['Últimos 12 meses', '2024', '2025', '2026*'])
  assert.equal(e[2].ingresos, 1200); assert.equal(e[0].ganancia, 660) // jul-25 a hoy: junio de 2026 aún no tiene ventas
  assert.match(titularEjecutivo(doceMeses(porMes, HOY), null).titulo, /^En 12 meses entraron/)
})
