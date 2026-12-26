import { beforeEach, describe, expect, it, vi } from 'vitest'
import { filtrosGuardados, filtrosIniciales, guardarFiltros, mismosFiltros } from './filtrosGuardados'

const VACIOS = { estados: [], tipo: null, activo: 'todos' }
let datos
beforeEach(() => {
  datos = {}
  vi.stubGlobal('localStorage', { getItem: (k) => datos[k] ?? null, setItem: (k, v) => { datos[k] = v }, removeItem: (k) => { delete datos[k] } })
})

describe('filtros guardados', () => {
  it('cada módulo recupera los suyos', () => {
    guardarFiltros('a', { ...VACIOS, estados: ['x'], tipo: 'r' }, VACIOS)
    expect(filtrosIniciales('a', VACIOS)).toEqual({ estados: ['x'], tipo: 'r', activo: 'todos' })
    expect(filtrosIniciales('b', VACIOS)).toEqual(VACIOS)
  })
  it('guardar sin filtros quita los guardados', () => {
    guardarFiltros('a', { ...VACIOS, estados: ['x'] }, VACIOS)
    guardarFiltros('a', VACIOS, VACIOS)
    expect(filtrosGuardados('a', VACIOS)).toBe(null)
  })
  it('el orden de las opciones no cuenta como cambio', () => {
    expect(mismosFiltros({ e: ['a', 'b'] }, { e: ['b', 'a'] })).toBe(true)
    expect(mismosFiltros({ e: ['a'] }, { e: [] })).toBe(false)
  })
  it('conserva lo guardado cuando el filtro era de una sola opción', () => {
    datos['chikisdtv:filtros:a'] = JSON.stringify({ estados: 'x' })
    expect(filtrosIniciales('a', VACIOS).estados).toEqual(['x'])
    datos['chikisdtv:filtros:a'] = JSON.stringify({ estados: 2027 })
    expect(filtrosIniciales('a', VACIOS).estados).toEqual(['2027'])
    datos['chikisdtv:filtros:a'] = JSON.stringify({ estados: 'ALL' })
    expect(filtrosIniciales('a', VACIOS).estados).toEqual([])
  })
  it('descarta datos dañados, de otra forma o de filtros que ya no existen', () => {
    datos['chikisdtv:filtros:a'] = JSON.stringify({ estados: { x: 1 }, activo: 3, viejo: 1 })
    expect(filtrosIniciales('a', VACIOS)).toEqual(VACIOS)
    datos['chikisdtv:filtros:a'] = '{roto'
    expect(filtrosIniciales('a', VACIOS)).toEqual(VACIOS)
  })
  it('avisa si el navegador no deja guardar', () => {
    vi.stubGlobal('localStorage', { setItem: () => { throw new Error('lleno') } })
    expect(guardarFiltros('a', { ...VACIOS, tipo: 'r' }, VACIOS)).toBe(false)
  })
})
