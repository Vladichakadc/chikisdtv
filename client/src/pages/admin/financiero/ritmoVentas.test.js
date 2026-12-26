import { describe, it, expect } from 'vitest'
import { leerRitmo, ritmoVentas } from './ritmoVentas'

const meses = (valores, anio = 2025) => valores.map((v, i) => ({ key: `${anio + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`, ingLicencias: v }))

describe('¿las ventas aceleran o frenan?', () => {
  it('compara tres meses contra los tres anteriores, sin promediar porcentajes', () => {
    const r = ritmoVentas(meses([100, 200, 100, 200, 100, 100]))
    expect(r.reciente.pct).toBe(0) // el promedio de los porcentajes daría +20%
    expect(r.estado).toBe('estables')
    expect(ritmoVentas(meses([100, 100, 100, 150, 150, 150])).estado).toBe('aceleran')
    expect(ritmoVentas(meses([100, 100, 100, 50, 50, 50])).estado).toBe('frenan')
  })
  it('el primer mes del período elegido conserva su variación real', () => {
    const r = ritmoVentas(meses([100, 100, 100, 200, 100, 50]), 3)
    expect(r.serie.map(m => m.variacion)).toEqual([100, -50, -50])
    expect(r.serie[0].media).toBe(133)
  })
  it('no usa el mes en curso, ni los meses anteriores a la primera venta', () => {
    const r = ritmoVentas([...meses([0, 0, 100, 120]), { key: '2025-05', ingLicencias: 5, parcial: true }])
    expect(r.serie.map(m => m.mes)).toEqual(['2025-03', '2025-04'])
    expect(r.serie[0].variacion).toBe(null)
    expect(leerRitmo(r)).toContain('seis meses cerrados')
  })
  it('después de un mes en $0 no hay porcentaje, y compara con el mismo trimestre del año pasado', () => {
    expect(ritmoVentas(meses([100, 0, 100])).serie.map(m => m.variacion)).toEqual([null, -100, null])
    const r = ritmoVentas(meses([200, 200, 200, 100, 100, 100, 100, 100, 100, 100, 100, 100, 150, 150, 150]))
    expect([r.reciente.pct, r.anual.pct]).toEqual([50, -25])
    expect(leerRitmo(r)).toContain('25% menos')
    expect(leerRitmo(r)).not.toMatch(/NaN|null|undefined/)
  })
})
