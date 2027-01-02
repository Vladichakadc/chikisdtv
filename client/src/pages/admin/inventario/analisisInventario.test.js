import { describe, it, expect } from 'vitest'
import {
  prepararInventario, filtrarInventario, opcionesFiltros, porEstado, porReferencia, porProveedor, porMes, antiguedadBodega, composicionCosto, SIN_FECHA,
} from './analisisInventario'

const eq = (descripcion, estado, extra = {}) => ({
  descripcion, estado, proveedor: 'Amazon', fechaCompra: '2026-10-05', cantidad: 1, costoUniCOP: 100, costoTotalCOP: 100, precioSugerido: 150, ganancia: 50, ...extra,
})
const filas = [
  eq('HD', 'En Bodega', { cantidad: 3, costoTotalCOP: 300, ganancia: 150 }),
  eq('HD', 'En Bodega', { venta: { fecha: '2026-12-20', precioVenta: 160 } }),
  eq('4K', 'Averiado', { proveedor: ' ', fechaCompra: null, precioSugerido: 0, ganancia: null }),
  eq('4K', 'En Garantia', { costoUniCOP: 200, costoTotalCOP: 200, precioSugerido: 220 }),
  eq('4K', 'Prestado'),
]

describe('filtros', () => {
  it('combinan varias opciones dentro de cada filtro y entre filtros', () => {
    expect(filtrarInventario(filas, {})).toHaveLength(5)
    expect(filtrarInventario(filas, { estados: ['Vendido', 'Averiado'] })).toHaveLength(2)
    expect(filtrarInventario(filas, { estados: ['Vendido', 'Averiado'], referencias: ['HD'] })).toHaveLength(1)
    expect(filtrarInventario(filas, { proveedores: ['Sin proveedor'], meses: [SIN_FECHA] })).toHaveLength(1)
  })
  it('las opciones salen de los datos, con el mes más reciente primero', () => {
    const o = opcionesFiltros([...filas, eq('X', 'Vendido', { fechaCompra: '2026-11-01' })])
    expect(o.meses).toEqual(['2026-11', '2026-10', SIN_FECHA])
    expect(o.proveedores).toEqual(['Amazon', 'Sin proveedor'])
  })
})

it('por estado: suma todas las unidades y agrupa estados desconocidos', () => {
  const e = porEstado(filas)
  expect(e.map(x => [x.nombre, x.unidades])).toEqual([['En Bodega', 3], ['Vendido', 1], ['Averiado', 1], ['En Garantía', 1], ['Otro estado', 1]])
  expect(e.reduce((s, x) => s + x.inversion, 0)).toBe(800)
})

it('por referencia: capital solo de bodega y margen ponderado sin equipos sin precio', () => {
  const [a, b] = porReferencia(filas)
  expect(a).toMatchObject({ referencia: 'HD', unidades: 4, inversion: 400, capital: 300, ganancia: 150, margenPct: 50 })
  expect(b).toMatchObject({ referencia: '4K', capital: 0 })
  expect(b.margenPct).toBeCloseTo((370 - 300) / 300 * 100)
  expect(porReferencia([eq('Z', 'En Bodega', { precioSugerido: null })])[0].margenPct).toBeNull()
})

it('por proveedor', () => {
  expect(porProveedor(filas)).toEqual([{ proveedor: 'Amazon', unidades: 6, inversion: 700 }, { proveedor: 'Sin proveedor', unidades: 1, inversion: 100 }])
})

it('por mes: incluye los meses en cero y respeta el máximo', () => {
  expect(porMes(filas)).toEqual([
    { mes: '2026-10', compradas: 6, vendidas: 0 }, { mes: '2026-11', compradas: 0, vendidas: 0 }, { mes: '2026-12', compradas: 0, vendidas: 1 },
  ])
  expect(porMes(filas, 2).map(m => m.mes)).toEqual(['2026-11', '2026-12'])
  expect(porMes([])).toEqual([])
})

it('antigüedad: límites de los tramos y promedio por unidad', () => {
  const con = (fechaCompra, cantidad = 1) => eq('A', 'En Bodega', { fechaCompra, cantidad })
  const r = antiguedadBodega([con('2026-12-01'), con('2026-11-30'), con('2026-01-01', 2), con(null), eq('A', 'Vendido')], '2026-12-31')
  expect(r.tramos.map(t => t.unidades)).toEqual([1, 1, 0, 2, 1])
  expect(r.diasPromedio).toBe(Math.round((30 + 31 + 364 * 2) / 4))
  expect(antiguedadBodega([], '2026-12-31')).toMatchObject({ hay: false, diasPromedio: null })
})

it('composición del costo: solo importados, multiplicado por unidades', () => {
  const imp = eq('A', 'En Bodega', { cantidad: 2, costoUnitarioUSD: 20, envioUSD: 5, impuestosUSD: 0, transporteCOP: 1000, trm: 4000 })
  const r = composicionCosto([imp, eq('B', 'En Bodega')])
  expect(r.equipos).toBe(2)
  expect(r.partes.map(p => [p.nombre, p.valor])).toEqual([['Equipo (USD)', 160000], ['Envío (USD)', 40000], ['Transporte (COP)', 2000]])
})

it('por mes: el mes en curso aparece aunque aún no tenga movimientos', () => {
  expect(porMes(filas, 12, '2027-01').at(-1)).toEqual({ mes: '2027-01', compradas: 0, vendidas: 0 })
  expect(porMes(filas, 12, '2026-11').at(-1).mes).toBe('2026-12')
})

it('un equipo, proveedor o estado escrito de varias formas sale una sola vez en los filtros', () => {
  const l = prepararInventario([eq('Fire TV 4K MAX', 'Vendido'), eq('Fire TV 4K MAX', 'vendido '), eq('fire tv 4kmax', 'EN GARANTIA', { proveedor: 'AMAZON ' })])
  expect(opcionesFiltros(l)).toMatchObject({ estados: ['En Garantía', 'Vendido'], referencias: ['Fire TV 4K MAX'], proveedores: ['Amazon'] })
  expect(filtrarInventario(l, { referencias: ['Fire TV 4KMAX'], proveedores: ['amazon'] })).toHaveLength(3)
})
