import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MAX_VISTAS, alternarGrupo, filtrosGuardados, filtrosIniciales, guardarFiltros, guardarVista, mismosFiltros, quitarVista, vistasGuardadas } from './filtrosGuardados'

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

describe('vistas con nombre', () => {
  it('guarda varias, reemplaza la del mismo nombre y las quita', () => {
    guardarVista('a', ' Deben ', { ...VACIOS, estados: ['x'] }, VACIOS)
    guardarVista('a', 'Otra', { ...VACIOS, tipo: 'r' }, VACIOS)
    expect(guardarVista('a', 'deben', { ...VACIOS, estados: ['y'] }, VACIOS).map(v => [v.nombre, v.valores.estados])).toEqual([['deben', ['y']], ['Otra', []]])
    expect(vistasGuardadas('b', VACIOS)).toEqual([])
    expect(quitarVista('a', 'deben', VACIOS).map(v => v.nombre)).toEqual(['Otra'])
  })
  it('sin nombre, llena o dañada no rompe nada', () => {
    expect(guardarVista('a', '  ', VACIOS, VACIOS)).toBe(null)
    for (let i = 0; i < MAX_VISTAS; i++) guardarVista('a', `v${i}`, VACIOS, VACIOS)
    expect(guardarVista('a', 'una más', VACIOS, VACIOS)).toBe(null)
    expect(guardarVista('a', 'V3', VACIOS, VACIOS)).toHaveLength(MAX_VISTAS)
    datos['chikisdtv:vistas:a'] = '[{"nombre":"m","valores":{"estados":"no es lista","viejo":1}},null,{"nombre":5}]'
    expect(vistasGuardadas('a', VACIOS)).toEqual([{ nombre: 'm', valores: VACIOS }])
  })
})

it('una barra de “Otros” elige las opciones que no tienen barra propia', () => {
  const op = ['En bodega', 'Vendido', 'Prestado', 'Perdido']
  expect(alternarGrupo([], 'En Bodega', op, ['En Bodega', 'Vendido'])).toEqual(['En bodega'])
  const otros = alternarGrupo(['Vendido'], 'Otro estado', op, ['En Bodega', 'Vendido'])
  expect(otros).toEqual(['Vendido', 'Prestado', 'Perdido'])
  expect(alternarGrupo(otros, 'Otro estado', op, ['En Bodega', 'Vendido'])).toEqual(['Vendido'])
  expect(alternarGrupo(['Vendido'], 'Otro estado', ['Vendido'], ['Vendido'])).toEqual(['Vendido'])
})
