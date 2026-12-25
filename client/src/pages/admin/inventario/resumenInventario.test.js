import { describe, it, expect } from 'vitest'
import { estadoVisible, resumenInventario, resumenDispositivos } from './resumenInventario'

const eq = (descripcion, estado, extra = {}) => ({
  descripcion, estado, cantidad: 1, costoUniCOP: 100, costoTotalCOP: 100, precioSugerido: 130, ganancia: 30, ...extra,
})
const filas = [
  eq('Fire TV HD', 'En Bodega', { cantidad: 3, costoTotalCOP: 300, ganancia: 90 }),
  eq('Fire TV HD', 'En Bodega', { venta: { precioVenta: 150 } }),
  eq('Fire TV 4K', 'Vendido'),
  eq('Fire TV 4K', 'Averiado'),
]

describe('estadoVisible', () => {
  it('la venta asociada manda sobre el estado manual', () => {
    expect(filas.map(estadoVisible)).toEqual(['En Bodega', 'Vendido', 'Vendido', 'Averiado'])
    expect(estadoVisible({ estado: ' en bodega ' })).toBe('En Bodega')
    expect(estadoVisible({})).toBe('Vendido')
  })
})

describe('resumenInventario', () => {
  it('cuenta unidades y no confunde averiados con vendidos', () => {
    expect(resumenInventario(filas)).toMatchObject({
      unidades: 6, referencias: 2, enBodega: 3, vendidos: 2, otros: 1, inversion: 600,
      gananciaPotencial: 90, capitalBodega: 300, valorVentaBodega: 390,
      unidadesConVenta: 1, ingresosRealizados: 150, gananciaRealizada: 50,
    })
  })
  it('las cifras de cada filtro suman el total', () => {
    const [todo, hd, k4] = [filas, filas.slice(0, 2), filas.slice(2)].map(resumenInventario)
    for (const k of ['unidades', 'enBodega', 'vendidos', 'otros', 'inversion', 'capitalBodega', 'gananciaRealizada']) {
      expect(hd[k] + k4[k]).toBe(todo[k])
    }
  })
  it('sin resultados queda en cero y sin margen', () => {
    expect(resumenInventario([])).toMatchObject({ unidades: 0, referencias: 0, inversion: 0, margenRealizado: null })
  })
})

it('resumenDispositivos', () => {
  expect(resumenDispositivos([{ tipo: 'Smart TV', activo: true }, { tipo: 'PC', activo: false }]))
    .toEqual({ total: 2, activos: 1, inactivos: 1, firetv: 1 })
})
