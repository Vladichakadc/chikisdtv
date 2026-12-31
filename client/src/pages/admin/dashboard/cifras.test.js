import { test, expect } from 'vitest'
import { avisoSincronizado, crearCargador } from './cifras'

const luego = () => { let listo, falla; const p = new Promise((a, b) => { listo = a; falla = b }); return { p, listo, falla } }

test('guarda lo que llega y dice qué falló, sin perder lo demás', async () => {
  const visto = {}, cargar = crearCargador()
  const fallaron = await cargar([
    { nombre: 'ventas', pedir: async () => 1, guardar: d => { visto.ventas = d } },
    { nombre: 'bajas', pedir: async () => { throw new Error('500') }, guardar: d => { visto.bajas = d } },
    { nombre: 'metas', pedir: () => { throw new Error('antes de pedir') }, guardar: () => {} },
  ])
  expect(fallaron).toEqual(['bajas', 'metas'])
  expect(visto).toEqual({ ventas: 1 })
})

test('una respuesta vieja que llega tarde no pisa a la nueva', async () => {
  let visto = null
  const cargar = crearCargador(), a = luego(), b = luego(), f = (x) => [{ nombre: 'ventas', pedir: () => x.p, guardar: d => { visto = d } }]
  const una = cargar(f(a)), dos = cargar(f(b))
  b.listo('nueva'); await dos
  a.listo('vieja'); await una
  expect(visto).toBe('nueva')
})

test('si la nueva falla, la anterior que llega después sí sirve', async () => {
  let visto = null
  const cargar = crearCargador(), a = luego(), b = luego(), f = (x) => [{ nombre: 'ventas', pedir: () => x.p, guardar: d => { visto = d } }]
  const una = cargar(f(a)), dos = cargar(f(b))
  b.falla(new Error('red')); expect(await dos).toEqual(['ventas'])
  a.listo('anterior'); await una
  expect(visto).toBe('anterior')
})

test('el aviso nunca dice que todo está al día si algo falló', () => {
  expect(avisoSincronizado([], 8).tipo).toBe('success')
  expect(avisoSincronizado(['las bajas'], 8).texto).toBe('No se actualizó: las bajas. Ahí sigues viendo las cifras anteriores; lo demás está al día.')
  expect(avisoSincronizado(['a', 'b', 'c'], 8).texto).toContain('a, b y c')
  expect(avisoSincronizado(['a', 'b'], 2).texto).toContain('conexión')
})
