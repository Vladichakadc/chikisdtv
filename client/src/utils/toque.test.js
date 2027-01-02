import { expect, it, vi } from 'vitest'
import { alTocar, confirmado } from './toque'

it('con el mouse filtra al primer clic', () => {
  const elegir = vi.fn()
  const { onClick } = alTocar(elegir, 'mes')
  onClick({ payload: { mes: '2026-03', v: 1 } })
  onClick({ mes: '2026-04' })
  onClick({ payload: {} })
  expect(elegir.mock.calls.map(c => c[0])).toEqual(['2026-03', '2026-04'])
  expect(alTocar(null)).toEqual({})
})
it('en el celular el primer toque solo muestra el detalle', () => {
  const con = (clave, ahora) => confirmado(clave, { tactil: true, ahora })
  expect([con('a', 1000), con('b', 1500), con('b', 2000)]).toEqual([false, false, true])
  expect([con('b', 2500), con('b', 9000)]).toEqual([false, false]) // pasó mucho tiempo
})
