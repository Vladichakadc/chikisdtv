import { describe, expect, test } from 'vitest'
import { calcularPulso, serieHastaHoy } from './pulso'

const hoy = new Date(2026, 10, 15) // 15 nov 2026 (30 días)
const cifras = (ingresos, costos, mrr) => ({ ingresos, costos, mrr, ingLicencias: ingresos, costoLicencias: costos })
// Cada mes llevaba la mitad el día 15
const mes = (key, ...c) => ({ key, ...cifras(...c), alDia: cifras(...c.map(v => v / 2)) })
const porMes = [
  // 12 meses anteriores (nov 2024 – oct 2025): 1.000.000 c/u, costo 400.000
  ...Array.from({ length: 12 }, (_, i) => {
    const d = new Date(2024, 10 + i, 1)
    return mes(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, 1000000, 400000, 800000)
  }),
  // los 12 siguientes (nov 2025 – oct 2026): 1.200.000, costo 360.000
  ...Array.from({ length: 12 }, (_, i) => {
    const d = new Date(2025, 10 + i, 1)
    return mes(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, 1200000, 360000, 1000000 + i * 10000)
  }),
  { key: '2026-11', ...cifras(600000, 180000, 555000), parcial: true }, // mes en curso, día 15
]
const bi = { porMes, kpis: { ticketPromedio: 50000, concentracionTop20Pct: 47.9 } }
const operacion = {
  pantallas: { ocupadas: 100, total: 120, libres: 20 },
  guia: [{ pantallas: 3, valor: 90000, sinPago: 1, clientes: [{}, {}] }, { pantallas: 1, valor: 15000, sinPago: 0, clientes: [{}] }],
}
const retencion = {
  movimientos: [
    { mes: '2026-08', llegan: 5, seVan: 2, neto: 3, conServicio: 100 },
    { mes: '2026-09', llegan: 4, seVan: 6, neto: -2, conServicio: 98 },
    { mes: '2026-10', llegan: 6, seVan: 4, neto: 2, conServicio: 100 },
  ],
}
const stats = { montoDeudaTotal: 197260 } // ≈ 5 días de venta (14,4 M / 365 = 39.452/día)

const porId = (p) => Object.fromEntries(p.tarjetas.map(t => [t.id, t]))

describe('pulso del negocio', () => {
  test('la serie llega hasta hoy: el último mes es lo que va más los días que faltaban del anterior', () => {
    const s = serieHastaHoy([{ key: '2026-10', ingresos: 7, alDia: { ingresos: 3 } }, { key: '2026-11', ingresos: 5 }], 'ingresos', 3, hoy)
    expect(s.map(x => [x.key, x.valor])).toEqual([['2026-09', 0], ['2026-10', 3], ['2026-11', 9]])
  })

  const t = porId(calcularPulso({ bi, operacion, retencion, stats }, { hoy }))

  test('proyección de cierre: ritmo diario × días del mes', () => {
    expect(t.proyeccion.valor).toBe(1200000) // 600.000 / 15 × 30
    expect(t.proyeccion.delta).toBe(0) // vs octubre 1.200.000
  })

  test('MRR del último mes, hasta hoy', () => {
    expect(t.mrr.valor).toBe(1110000)
    expect(t.mrr.delta).toBe(0.5)
  })

  test('clientes: neto de 3 meses y abandono del último mes', () => {
    expect(t.neto.valor).toBe(3)
    expect(t.churn.valor).toBe(4.1) // 4 / 98
    expect(t.churn.tono).toBe('bueno')
  })

  test('margen de 12 meses y variación en puntos', () => {
    expect(t.margen.valor).toBe(70)
    expect(t.margen.delta).toBe(9.5) // 70% vs 60,5%
  })

  test('economía por pantalla, regla del 40 y cartera', () => {
    expect(t.pantalla.valor).toBe(12000 - 3600) // (1.200.000 − 360.000) / 100 ocupadas
    expect(t.regla40.valor).toBe(89) // +19% crecimiento + 70% margen
    expect(t.cartera.valor).toBe(5)
    expect(t.enJuego.valor).toBe(105000) // último pago de cada pantalla
    expect(t.enJuego.detalle).toBe('3 clientes · 4 pantallas por renovar · 1 sin pago registrado, no suma')
    expect(t.concentracion.valor).toBe(47.9)
  })

  test('comparar contra el mismo mes del año anterior', () => {
    const bi2 = { ...bi, porMes: bi.porMes.map(m => (m.key === '2025-11' ? { ...m, ingresos: 800000, mrr: 900000 } : m)) }
    const a = porId(calcularPulso({ bi: bi2, operacion, retencion, stats }, { hoy, comparar: 'anio' }))
    expect(a.proyeccion.delta).toBe(50) // 1.200.000 vs nov 2025 (800.000)
    expect(a.proyeccion.deltaTexto).toBe('vs nov 2025')
  })
})
