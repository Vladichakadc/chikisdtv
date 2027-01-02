import { describe, it, expect } from 'vitest'
import {
  mesVenta, prepararVentas, filtrarVentas, opcionesVentas, resumenVentas, porTipo, porMedio, porAnio, porMarca, porGarantia, porMes, SIN_FECHA, SIN_FILTROS, incluyeMesActual,
} from './analisisDispositivos'

const v = (tipoFire, fecha, precioVenta, costo, extra = {}) => ({ tipoFire, fecha, precioVenta, costo, estado: 'Activo', garantia: 'SI', medioPago: 'Nequi', ...extra })
const ventas = prepararVentas([
  v('Fire TV 4K MAX', '2025-11-10', 300, 200, { garantia: 'NO' }),
  v('Fire TV 4K MAX', '2026-01-10', 300, 200),
  v('FireTV Stick 4K Max', '2026-01-20', 280, null, { medioPago: 'nu bank' }),
  v('Watch ONN 4K Original', '2026-03-05', 150, 100, { debe: 'SI', saldoDebe: 50, medioPago: 'UN' }),
  v(null, null, 100, 120, { estado: 'Inactivo', debe: 'NO', saldoDebe: 99 }),
])

it('mesVenta: usa la fecha y, si falta, los campos año y mes', () => {
  expect(mesVenta({ fecha: '2026-02-01', anio: '2020', mes: 'Enero' })).toBe('2026-02')
  expect(mesVenta({ anio: '2024', mes: 'Septiembre' })).toBe('2024-09')
  expect(mesVenta({ anio: '2024' })).toBeNull()
})

it('une los nombres del mismo equipo con la forma más usada', () => {
  expect(porTipo(ventas).map(t => [t.nombre, t.unidades])).toEqual([['Fire TV 4K MAX', 3], ['Watch ONN 4K Original', 1], ['No especificado', 1]])
})

describe('filtros', () => {
  it('combinan varias opciones y filtros', () => {
    expect(filtrarVentas(ventas, SIN_FILTROS)).toHaveLength(5)
    expect(filtrarVentas(ventas, { ...SIN_FILTROS, anios: ['2025', '2026'] })).toHaveLength(4)
    expect(filtrarVentas(ventas, { ...SIN_FILTROS, anios: ['2026'], meses: ['enero', 'marzo'], medios: ['NU'] })).toHaveLength(2)
    expect(filtrarVentas(ventas, { ...SIN_FILTROS, garantias: ['Vencida'] })).toHaveLength(1)
  })
  it('las opciones van en orden de calendario', () => {
    const o = opcionesVentas(ventas)
    expect(o.anios).toEqual(['2026', '2025', SIN_FECHA])
    expect(o.meses).toEqual(['enero', 'marzo', 'noviembre', SIN_FECHA])
  })
})

it('resumen: mismas reglas que Venta de Equipos y aviso de ventas sin costo', () => {
  expect(resumenVentas(ventas)).toMatchObject({ total: 5, activos: 4, ingresos: 1130, costo: 620, utilidad: 510, sinCosto: 1, ticket: 226, enGarantia: 4, conDeuda: 1, porCobrar: 50 })
  expect(resumenVentas([])).toMatchObject({ total: 0, margenPct: null, ticket: 0 })
})

it('utilidad por equipo: solo con ventas que tienen costo', () => {
  const [max, , otro] = porTipo(ventas)
  expect(max).toMatchObject({ ingresos: 880, utilidad: 200, conCosto: 2 })
  expect(max.margenPct).toBeCloseTo(33.33, 1)
  expect(otro.utilidad).toBe(-20)
  expect(porTipo(prepararVentas([v('X', '2026-01-01', 100, 0)]))[0].utilidad).toBeNull()
})

it('marca, garantía, medio y año', () => {
  expect(porMarca(ventas).map(m => [m.nombre, m.unidades])).toEqual([['Fire TV', 3], ['ONN', 1], ['Otras', 1]])
  expect(porGarantia(ventas).map(g => g.valor)).toEqual([4, 1])
  expect(porMedio(ventas).map(m => [m.nombre, m.ingresos])).toEqual([['Nequi', 700], ['NU', 430]])
  expect(porAnio(ventas).map(a => [a.nombre, a.ingresos])).toEqual([['2025', 300], ['2026', 730]])
})

it('por mes: orden cronológico, meses en cero y máximo', () => {
  expect(porMes(ventas).map(m => [m.mes, m.unidades])).toEqual([['2025-11', 1], ['2025-12', 0], ['2026-01', 2], ['2026-02', 0], ['2026-03', 1]])
  expect(porMes(ventas, 2).map(m => m.mes)).toEqual(['2026-02', '2026-03'])
  expect(porMes([])).toEqual([])
})

it('por mes: el mes en curso aparece aunque aún no tenga ventas', () => {
  expect(porMes(ventas, 3, '2026-04').map(m => [m.mes, m.unidades])).toEqual([['2026-02', 0], ['2026-03', 1], ['2026-04', 0]])
})

it('si lo último es muy viejo no muestra puros ceros, y los filtros deciden si va el mes actual', () => {
  expect(porMes(ventas, 3, '2027-08').at(-1).mes).toBe('2026-03')
  expect(incluyeMesActual({ anios: [], meses: [] }, '2026-12-31')).toBe(true)
  expect(incluyeMesActual({ anios: ['2026'], meses: ['diciembre'] }, '2026-12-31')).toBe(true)
  expect(incluyeMesActual({ anios: ['2025'], meses: [] }, '2026-12-31')).toBe(false)
  expect(incluyeMesActual({ anios: [], meses: ['enero'] }, '2026-12-31')).toBe(false)
})

it('cobro, estado y garantía: sin mayúsculas repetidas y sin inventar vencimientos', () => {
  const l = prepararVentas([v('ONN', '2026-01-01', 1, 1, { estado: 'ACTIVO', debe: 'SI', saldoDebe: 10 }), v('onn', null, 1, 1, { estado: 'activo ', garantia: 'NO', debe: 'SI', saldoDebe: 0 })])
  expect(opcionesVentas(l)).toMatchObject({ tipos: [l[0]._tipo], estados: ['Activo'], garantias: ['Vigente', SIN_FECHA], cobros: ['Al día', 'Debe'] })
  expect(filtrarVentas(l, { ...SIN_FILTROS, cobros: ['Debe'] })).toHaveLength(1)
})
