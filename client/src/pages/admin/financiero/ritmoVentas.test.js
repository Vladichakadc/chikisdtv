import { describe, it, expect } from 'vitest'
import { compararVariables, leerRitmo, ritmoVentas } from './ritmoVentas'

// valores: ingresos, o [ingresos, pagos, costos, activaciones]
const meses = (valores) => valores.map((v, i) => {
  const [ing, pagos = 1, costo = 0, act = 0] = [].concat(v)
  return { key: `${2025 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`, ingLicencias: ing, numVentas: pagos, costoLicencias: costo, numActivaciones: act }
})
const rep = (n, v) => Array(n).fill(v)
const de = (r, clave) => r.tablero.find(v => v.clave === clave)
const limpio = (t) => expect(t).not.toMatch(/NaN|null|undefined|Infinity/)

describe('¿las ventas aceleran o frenan?', () => {
  it('compara tres meses contra los tres anteriores, sin promediar porcentajes', () => {
    const r = ritmoVentas(meses([100, 200, 100, 200, 100, 100]))
    expect(de(r, 'ingresos').reciente).toBe(0) // el promedio de los porcentajes daría +20%
    expect(r.fase).toBe('estable')
  })
  it('la fase cruza la dirección reciente con el año pasado', () => {
    const fase = (anio, antes, ahora) => ritmoVentas(meses([...rep(3, anio), ...rep(6, 100), ...rep(3, antes), ...rep(3, ahora)])).fase
    expect(fase(100, 120, 150)).toBe('expansion')
    expect(fase(100, 200, 150)).toBe('desaceleracion')
    expect(fase(300, 100, 150)).toBe('recuperacion')
    expect(fase(300, 200, 150)).toBe('contraccion')
    expect(fase(300, 150, 150)).toBe('contraccion')
    expect(fase(100, 100, 102)).toBe('estable')
  })
  it('el primer mes del período elegido conserva su variación real', () => {
    const s = ritmoVentas(meses([100, 100, 100, 200, 100, 50]), 3).serie('ingresos')
    expect(s.map(m => m.mensual)).toEqual([100, -50, -50])
    expect(Math.round(s[0].media)).toBe(133)
  })
  it('el mes en curso sale, pero se compara al mismo día; los meses antes de la primera venta no', () => {
    const l = meses([0, 0, 100, 120]).map(m => ({ ...m, alDia: { ...m, ingLicencias: m.ingLicencias / 2 } }))
    const r = ritmoVentas([...l, { key: '2025-05', ingLicencias: 90, numVentas: 1, parcial: true }])
    expect(r.meses).toEqual(['2025-03', '2025-04', '2025-05'])
    expect(r.serie('ingresos').at(-1)).toMatchObject({ parcial: true, mensual: 50, movil: null }) // 90 contra 60 el mismo día
    expect(leerRitmo(r)).toContain('seis meses con ventas')
    expect(ritmoVentas([]).tablero).toEqual([])
  })
  it('separa cuánto viene de más pagos y cuánto del valor de cada uno', () => {
    const { causa } = ritmoVentas(meses([...rep(3, [100, 10, 1]), ...rep(3, [240, 20, 1])]))
    expect(causa).toMatchObject({ total: 420, porPagos: 330, porValor: 90, pagos: [30, 60] })
    expect(leerRitmo(ritmoVentas(meses([...rep(3, [100, 10]), ...rep(3, [50, 10])])))).toContain('**valor de cada pago**, que bajó de $10 a $5')
  })
  it('costos, ganancia y margen: margen en puntos, y sin recargas no se compara', () => {
    const r = ritmoVentas(meses([...rep(3, [100, 1, 40]), ...rep(3, [110, 1, 66])]))
    expect([de(r, 'costos').reciente, de(r, 'ganancia').reciente, de(r, 'margen').reciente]).toEqual([65, -26.7, -20])
    expect(leerRitmo(r)).toContain('costos pesan más')
    limpio(leerRitmo(r))
    const sin = ritmoVentas(meses([...rep(3, [100, 1, 40]), ...rep(3, [110, 1, 0])]))
    expect([de(sin, 'margen').ahora, de(sin, 'ganancia').reciente]).toEqual([null, null])
    limpio(leerRitmo(sin))
  })
  it('año a año, suma de 12 meses y varias variables con base 100', () => {
    const r = ritmoVentas(meses([...rep(12, [100, 10, 120]), ...rep(3, [150, 10, 60])]), 6)
    expect(r.serie('ingresos').at(-1)).toMatchObject({ interanual: 50, movil: 1350, media: 150 })
    const c = compararVariables(r, ['ingresos', 'pagos', 'ganancia'])
    expect(c.filas.at(-1)).toEqual({ mes: '2026-03', ingresos: 150, pagos: 100 })
    expect(c.sinBase.map(v => v.clave)).toEqual(['ganancia']) // empieza en pérdida
  })
})
