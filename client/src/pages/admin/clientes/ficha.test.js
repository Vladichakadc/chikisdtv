import { expect, it } from 'vitest'
import { textoSinId } from './ficha'

it('textoSinId une solo lo que hay', () => {
  expect(textoSinId({ pagos: 2, equipos: 0, bajas: 1, pantallas: 3 })).toBe('2 pagos, 1 baja y 3 pantallas')
  expect(textoSinId({ pagos: 1 })).toBe('1 pago')
  expect(textoSinId({})).toBe('')
})
