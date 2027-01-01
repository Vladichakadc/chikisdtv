import { describe, expect, test } from 'vitest'
import { analizar, coloresDeMedios, escenariosDolar, margenPorPlan, mesesDeMeta, normalizar, recomendaciones, tarjetas, tarjetasCreditos, textoPeriodo, titular, totalesDe, totalesPlanes } from './lecturas'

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

  test('créditos: total, mes normal, última recarga y cuentas que alcanzan', () => {
    const filas = normalizar([
      r('2025', 'ENERO', 9000, { creditos: 100, fecha: '2025-01-10' }),
      r('2026', 'ENERO', 9000, { creditos: 200, fecha: '2026-01-10' }), r('2026', 'FEBRERO', 9000, { creditos: 100, fecha: '2026-02-10' }),
      r('2026', 'MARZO', 9000, { creditos: 50, fecha: '2026-03-13' }), r('2026', 'MARZO', 9000, { creditos: 51, fecha: '2026-03-13' }),
      r('2026', 'MARZO', 9000, { creditos: null, fecha: '2026-03-14' }),
    ])
    const ver = (anios, comparaPeriodo) => Object.fromEntries(tarjetasCreditos(analizar(filas, { ...SIN, anios }, HOY), { comparaPeriodo, hoy: HOY }).map(c => [c.clave, c]))
    const c = ver(['2026'], true)
    expect(c.creditos.valor).toBe('401')
    expect(c.creditos.nota).toBe('en 4 recargas; 1 sin anotar')
    expect(c.creditos.cambio).toBe(301) // 401 contra 100
    expect(c.creditosMes.valor).toBe('150') // marzo va en curso
    expect(c.creditosUltima.valor).toBe('101') // dos el mismo día
    expect(c.creditosUltima.nota).toMatch(/^13 de .*hace 2 días$/)
    expect(c.creditosCuentas.valor).toBe('66 cuentas')
    expect(ver([], false).creditos.cambio).toBeUndefined()
  })

  test('créditos: sin fecha exacta o sin el dato no inventa', () => {
    const ver = (filas) => tarjetasCreditos(analizar(normalizar(filas), SIN, HOY), { comparaPeriodo: false, hoy: HOY })
    expect(ver([r('2026', 'ENERO', 9000)])[2].nota).not.toMatch(/hace/)
    expect(ver([r('2026', 'ENERO', 9000, { creditos: 0 })]).map(c => c.valor)).toEqual(['—', '—', '—', '—'])
    expect(ver([]).map(c => c.valor)).toEqual(['—', '—', '—', '—'])
  })

  test('el total de las gráficas es la suma de lo filtrado, y lo que no se suma va como promedio', () => {
    const ver = (f) => totalesDe(analizar(datos, { ...SIN, ...f }, HOY).total)
    const d = analizar(datos, { ...SIN, anios: ['2026'] }, HOY), t = ver({ anios: ['2026'] })
    expect(t.gasto[0]).toEqual(['Total', '$301.200'])
    expect(d.serie.reduce((s, m) => s + m.gasto, 0)).toBe(301200) // lo mismo que suman las barras
    expect(t.creditos[0]).toEqual(['Total', '90 créditos'])
    expect(t.porPantalla[0]).toEqual(['Promedio', '$7.400'])
    expect(ver({}).creditos[0][1]).toBe('180 créditos')
    expect(ver({ anios: ['2020'] }).gasto).toEqual([])
    const p = totalesPlanes([{ ingresos: 100, costo: 90 }, { ingresos: 300, costo: 110 }])
    expect(p.margen[0][1]).toBe('50%') // de las sumas, no el promedio de 10% y 63%
    expect(totalesPlanes([]).pesos).toEqual([])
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
