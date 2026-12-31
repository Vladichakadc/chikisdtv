import { describe, it, expect } from 'vitest'
import { aServidor, composicionIngreso, hayFiltros, SIN_FILTROS, TEXTOS, ventasDeAnios, ventasDelAnio } from './filtroResultados'
import { narrarVentasAnio, narrarVentasAnios, narrarVentasMes } from './narrativas'
import { lecturaFinanciera } from './lecturaFinanciera'

const m = (key, lic, equ, x = {}) => ({ key, anio: key.slice(0, 4), ingresos: lic + equ, ingLicencias: lic, ingEquipos: equ, numVentas: lic ? 1 : 0, unidades: equ ? 2 : 0, movimientos: (lic ? 1 : 0) + (equ ? 2 : 0), ...x })
const historial = [m('2025-01', 100, 0), m('2025-02', 100, 100), m('2025-03', 500, 0, { alDia: { ingresos: 20, movimientos: 1 } }), m('2026-01', 150, 50), m('2026-02', 0, 0), m('2026-03', 30, 0, { parcial: true })]

describe('filtros de resultados', () => {
  it('se traducen al formato de Análisis Financiero', () => {
    expect(hayFiltros(SIN_FILTROS)).toBe(false)
    expect(aServidor(SIN_FILTROS)).toEqual({ lineas: [], anios: [], meses: [] })
    expect(aServidor({ linea: 'equipos', anios: ['2026'], meses: [] }).lineas).toEqual(['Equipos'])
  })
  it('el año suma lo de todos sus meses y compara el que va en curso al mismo día', () => {
    const r = ventasDelAnio(historial, 2026)
    expect([r.totalIngresos, r.totalVentas]).toEqual([230, 4])
    expect(r.periodo).toBe('Ene a Mar, hasta hoy')
    expect(r.promedioMensual).toBe(100) // 200 en dos meses cerrados, uno en $0
    expect(r.crecimientoIngresosPct).toBe(-28.1) // 230 frente a 320: marzo de 2025 llevaba 20 el mismo día
  })
  it('respeta los meses elegidos', () => {
    const r = ventasDelAnio(historial, 2026, { meses: ['1'], mes: 1 })
    expect(r.filas.map(f => f.label)).toEqual(['Ene'])
    expect(r.mesDetalle.crecimientoIngresosPct).toBe(100)
    expect(narrarVentasMes(r.mesDetalle, 2026, TEXTOS.todas)).toContain('100% más que en Ene 2025')
  })
  it('sin año anterior no inventa una comparación', () => {
    const r = ventasDelAnio(historial, 2025)
    expect(r.crecimientoIngresosPct).toBe(null)
    expect(narrarVentasAnio(r, 2025, TEXTOS.equipos)).toContain('No hay ventas de 2024')
  })
  it('varios años suman lo de cada uno y promedian solo meses cerrados', () => {
    const r = ventasDeAnios(historial, [2025, 2026])
    expect(r.porAnio.map(a => a.totalIngresos)).toEqual([800, 230])
    expect([r.totalIngresos, r.totalVentas]).toEqual([1030, 9])
    expect(r.promedioMensual).toBe(71) // 1.000 en 14 meses cerrados: 12 de 2025 y 2 de 2026
    expect([r.mejorMes.label, r.mejorMes.anio]).toEqual(['Mar', 2025])
    expect(narrarVentasAnios(r, TEXTOS.todas, '2025 y 2026')).toContain('2026 trajo 28,1% menos que 2025')
    expect(ventasDeAnios(historial, [2025, 2026], { meses: ['1'] }).totalIngresos).toBe(300)
  })
  it('las partes de la torta suman el ingreso de la línea', () => {
    const d = { tipoPago: [{ tipo: 'Renovacion', total: 70 }, { tipo: 'Otro', total: 5 }], kpis: { ingresosEquipos: 25 }, tiposEquipo: ['a', 'b', 'c', 'd', 'e', 'f'].map(nombre => ({ nombre, ingresos: 10 })) }
    const suma = (l) => l.reduce((s, p) => s + p.valor, 0)
    expect(suma(composicionIngreso(d, 'todas'))).toBe(100)
    expect(composicionIngreso(d, 'equipos').map(p => p.valor)).toEqual([10, 10, 10, 10, 20])
  })
  it('la lectura de equipos no habla de recargas, renovaciones ni planes', () => {
    const bi = {
      porAnio: [{ anio: '2026', parcial: true, ingresos: 200, costos: 100, ingLicencias: 0, costoLicencias: 0 }], porMes: historial,
      kpis: { ingresosTotales: 200, costosTotales: 100, gananciaTotal: 100, margenPctTotal: 50, unidadesEquipos: 2, churnPct: 10, ingresoRenovacionPct: 0, numPagos: 0 },
    }
    const t = lecturaFinanciera(bi, new Date(2026, 2, 5), { linea: 'equipos', anios: [], meses: [] }).map(i => i.text).join(' ')
    expect(t).toContain('2 equipos por $200')
    expect(t).not.toMatch(/recarga|renova|planes|NaN|undefined/i)
  })
})
