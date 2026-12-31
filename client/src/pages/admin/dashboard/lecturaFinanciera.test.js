import { describe, it, expect } from 'vitest'
import { lecturaFinanciera, aniosCompletos } from './lecturaFinanciera'

const hoy = new Date(2026, 11, 15)
const mes = (key, ingresos) => ({ key, anio: key.slice(0, 4), ingresos })
const bi = (x = {}) => ({
  porAnio: [
    { anio: '2024', ingresos: 240000, costos: 100000, ingLicencias: 240000, costoLicencias: 100000 },
    { anio: '2025', ingresos: 4320000, costos: 900000 },
    { anio: '2026', ingresos: 3030000, costos: 500000, parcial: true },
  ],
  porMes: [mes('2024-10', 80000), mes('2025-09', 100000), mes('2025-10', 100000), mes('2025-11', 100000),
    ...['06', '07', '08', '09', '10', '11'].map((m, i) => mes(`2026-${m}`, i % 2 ? 100000 : 50000))],
  tipoPago: [{ tipo: 'Renovacion', pctTotal: 68.4 }, { tipo: 'Activacion Pantalla', pctTotal: 31.6 }],
  comparativoYTD: { etiqueta: 'Ene–Nov', anioActual: 2026, anioAnterior: 2025, ingresosActual: 3030000, ingresosAnterior: 3960000, costosActual: 500000, costosAnterior: 900000, bajasActual: 1, bajasAnterior: 0 },
  kpis: { ingresosTotales: 7590000, costosTotales: 1500000, costosLicencias: 1500000, margenPctTotal: 80.2, ticketPromedio: 34658, puntoEquilibrioVentas: 44, numPagos: 219, tasaRenovacionPct: 94.5, ingresoRenovacionPct: 68.4, churnPct: 4.8, pantallasCanceladas: 1, concentracionTop20Pct: 40, arpu: 300000, numClientesCompradores: 20 },
  ...x,
})
const texto = (b) => lecturaFinanciera(b, hoy).map(i => `${i.title} ${i.text}`).join('\n')
const item = (b, t) => lecturaFinanciera(b, hoy).find(i => i.title.includes(t))

describe('lecturaFinanciera', () => {
  it('un primer año a medias no sirve para medir el crecimiento', () => {
    expect(aniosCompletos(bi().porAnio, bi().porMes)).toMatchObject({ incompleto: '2024', anios: [{ anio: '2025' }] })
    expect(texto(bi())).not.toContain('Años completos')
  })
  it('con años completos compara los dos últimos y da el promedio anual', () => {
    const b = bi({
      porAnio: [{ anio: '2023', ingresos: 1000000, costos: 1 }, { anio: '2024', ingresos: 2000000, costos: 1 }, { anio: '2025', ingresos: 4000000, costos: 1 }, { anio: '2026', ingresos: 1, costos: 1, parcial: true }],
      porMes: [mes('2023-01', 1000)],
    })
    expect(item(b, 'Años completos').text).toContain('subieron 100%')
    expect(item(b, 'Años completos').text).toContain('100% por año')
  })
  it('si ingresos y costos bajan, no lo llama favorable', () => {
    const i = item(bi(), 'Ene–Nov')
    expect(i.tone).toBe('bad')
    expect(i.text).toContain('Los ingresos bajaron 23,5%')
    expect(i.text).toContain('los costos bajaron 44,4%')
  })
  it('meses que suben y bajan no dan un crecimiento falso', () => {
    // 50+100+50 → 100+50+100: compara sumas, no promedia porcentajes
    const b = bi(); b.porMes = ['07', '08', '09', '10', '11', '12'].map((m, i) => mes(`2026-${m}`, i % 2 ? 100000 : 50000))
    expect(item(b, 'Ritmo').text).toContain('subieron 25%')
  })
  it('separa el ingreso de las renovaciones de su número de pagos', () => {
    expect(item(bi(), 'De dónde').text).toContain('68,4% del ingreso de licencias** (94,5% de los pagos)')
  })
  it('avisa si un año tiene ventas sin costos', () => {
    const b = bi(); b.porAnio[0].costoLicencias = 0
    expect(item(b, 'Cuánto queda').text).toContain('2024 tiene ventas pero no recargas')
    expect(item(b, 'Cuánto queda').tone).toBe('neutral')
  })
  it('dice cuando los pagos no cubren las recargas', () => {
    const b = bi(); b.kpis.numPagos = 10
    expect(item(b, 'Cuánto queda').text).toContain('todavía no se cubren')
  })
  it('sin año anterior no falla ni inventa la comparación', () => {
    const b = bi(); Object.assign(b.comparativoYTD, { ingresosAnterior: 0, costosAnterior: 0 })
    expect(item(b, 'Ene–Nov').text).toContain('No hay ingresos de 2025')
    const c = bi(); c.comparativoYTD.costosAnterior = 0
    expect(item(c, 'Ene–Nov').text).toContain('no hay costos de 2025')
    expect(texto(b) + texto(c)).not.toMatch(/NaN|null|undefined|Infinity/)
  })
  it('sin datos no muestra nada', () => {
    expect(lecturaFinanciera(null)).toBeNull()
    expect(lecturaFinanciera({ kpis: {}, porAnio: [] })).toBeNull()
  })
})
