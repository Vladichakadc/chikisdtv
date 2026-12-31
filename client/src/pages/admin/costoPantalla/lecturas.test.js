import { describe, expect, test } from 'vitest'
import { analizar, coloresDeMedios, escenariosDolar, margenPorPlan, mesesDeMeta, normalizar, recomendaciones, tarjetas, textoPeriodo, titular } from './lecturas'

const HOY = '2026-03-15'
const SIN = { anios: [], meses: [], medios: [], acciones: [] }
const r = (anio, mes, porPantalla, x = {}) => ({
  idRec: `${anio}${mes}${porPantalla}`, anio, mes, accion: 'Recarga', medioPago: 'NU', itemQuantity: 10, creditos: 30,
  costoCOP: 100000, impuesto4x100COP: 400, costoUSD: 25, trm: 4000, costoUnitarioCuentaCOP: 10000, costoPantallaCOP: porPantalla, ...x,
})
const datos = normalizar([
  r('2025', 'ENERO', 10000), r('2025', 'febrero ', 10000), r('2025', 'JUNIO', 50000),
  r('2026', 'ENERO', 8000, { itemQuantity: 30 }), r('2026', 'FEBRERO', 12000), r('2026', 'MARZO', 1000),
  r('2026', '', 99999), r(null, 'ENERO', 99999),
])

describe('análisis de costo pantalla', () => {
  test('descarta filas sin año o mes y pondera por cuentas', () => {
    expect(datos).toHaveLength(6)
    const d = analizar(datos, { ...SIN, anios: ['2026'], meses: ['1', '2'] }, HOY)
    expect(d.total.porPantalla).toBe(9000) // (8000×30 + 12000×10) / 40
    expect(d.total.gasto).toBe(200800)
  })

  test('las recargas sin costo no bajan el promedio', () => {
    const d = analizar(normalizar([r('2026', 'ENERO', 8000), r('2026', 'ENERO', 0)]), SIN, HOY)
    expect(d.total.porPantalla).toBe(8000)
  })

  test('la meta compara los mismos meses, con el que va en curso hasta el mismo día', () => {
    const { meta } = analizar(datos, SIN, HOY)
    expect([meta.anio, meta.tope]).toEqual(['2026', 3])
    expect(meta.previo.porPantalla).toBe(10000) // junio de 2025 no entra
    expect(meta.actual.porPantalla).toBe(7400) // con lo que va de marzo
    expect(meta.varPct).toBe(-26)
    expect(mesesDeMeta(meta, [])).toBe('enero a marzo, hasta hoy')
    expect(mesesDeMeta(meta, ['1', '3'])).toBe('enero, marzo, hasta hoy')
    expect(analizar(datos, { ...SIN, anios: ['2025', '2026'] }, HOY).meta).toBeNull()
    expect(analizar(datos, SIN, '2026-01-10').meta.previo.porPantalla).toBe(10000)
    const conFecha = normalizar([r('2025', 'MARZO', 9000, { fecha: '2025-03-20' }), r('2025', 'ENERO', 10000), r('2026', 'MARZO', 1000)])
    expect(analizar(conFecha, SIN, HOY).meta.previo.porPantalla).toBe(10000) // el 20 aún no llega
  })

  test('separa el efecto del dólar del precio del proveedor', () => {
    const filas = normalizar([r('2025', 'ENERO', 8000, { trm: 4000 }), r('2026', 'ENERO', 7500, { trm: 5000 })])
    const { meta } = analizar(filas, SIN, HOY)
    expect(meta.porDolar).toBe(2000)
    expect(meta.porProveedor).toBe(-2500)
    expect(meta.porDolar + meta.porProveedor).toBe(meta.cambio)
  })

  test('el mes en curso se marca y no compite por el mes más económico', () => {
    const d = analizar(datos, SIN, HOY)
    expect(d.serie.at(-1)).toMatchObject({ mes: '2026-03', parcial: true })
    expect(d.mejorMes.mes).toBe('2026-01')
    expect(d.peorMes.mes).toBe('2025-06')
  })

  test('el mes en curso aparece aunque aún no tenga recargas, salvo si se filtra otro año', () => {
    const filas = normalizar([r('2026', 'ENERO', 8000)])
    expect(analizar(filas, SIN, HOY).serie.map(m => m.mes)).toEqual(['2026-01', '2026-03'])
    expect(analizar(filas, { ...SIN, meses: ['1'] }, HOY).serie.length).toBe(1)
  })

  test('filtra por medio y acción, y el color de cada medio no cambia', () => {
    const filas = normalizar([r('2026', 'ENERO', 1, { medioPago: 'Nequi' }), r('2026', 'ENERO', 2), r('2026', 'ENERO', 3, { accion: 'Compra' })])
    expect(analizar(filas, { ...SIN, medios: ['Nequi'] }, HOY).total.recargas).toBe(1)
    expect(analizar(filas, { ...SIN, acciones: ['Compra'] }, HOY).total.recargas).toBe(1)
    const c = coloresDeMedios(filas)
    expect(c.NU).not.toBe(c.Nequi)
  })

  test('las tarjetas comparan solo con un año elegido', () => {
    const d = analizar(datos, { ...SIN, anios: ['2026'] }, HOY)
    const de = (o) => Object.fromEntries(tarjetas(d, o).map(t => [t.clave, t]))
    expect(de({ comparaPeriodo: true, pantallas: 100 }).pantalla.cambio).toBe(-26)
    expect(de({ comparaPeriodo: false, pantallas: 100 }).pantalla.cambio).toBeUndefined()
    expect(de({ comparaPeriodo: true, pantallas: 100 }).ahorro).toMatchObject({ titulo: 'Ahorro al año', completo: '$3.120.000' })
    expect(de({ comparaPeriodo: true, pantallas: 0 }).ahorro.valor).toBe('—')
  })

  test('sin recargas no inventa cifras', () => {
    const d = analizar([], SIN, HOY)
    expect(titular(d).titulo).toBe('Sin recargas en este período')
    expect(tarjetas(d, { comparaPeriodo: false, pantallas: 5 })[0].valor).toBe('—')
    expect(recomendaciones(d, null)).toEqual([])
  })

  test('margen por plan y escenarios del dólar', () => {
    const perf = { planes: [{ plan: 'Plan Anual', ingresos: 10, costoEstimado: 7, margenPctEstimado: 30 }, { plan: 'Otro', ingresos: 5, costoEstimado: null, margenPctEstimado: null }], costoPantalla: { vigente: 10000, trmVigente: 4000 }, totales: { pantallasVigentes: 10 } }
    expect(margenPorPlan(perf).map(p => p.plan)).toEqual(['Anual'])
    expect(escenariosDolar(perf).map(e => Math.round(e.total))).toEqual([90000, 100000, 110000, 120000])
    expect(escenariosDolar({})).toEqual([])
    expect(textoPeriodo({ anios: ['2026'], meses: ['2', '1'] })).toBe('enero, febrero de 2026')
  })
})
