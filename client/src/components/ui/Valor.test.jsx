import { describe, it, expect } from 'vitest'
import { anchoEnEm } from './Valor'

describe('anchoEnEm', () => {
  it('una cifra más larga necesita más ancho', () => {
    expect(anchoEnEm('$391.932.000')).toBeGreaterThan(anchoEnEm('$391,9 M'))
    expect(anchoEnEm('$391,9 M')).toBeGreaterThan(anchoEnEm(8))
  })
  it('los puntos ocupan menos que los números', () => {
    expect(anchoEnEm('1.000')).toBeLessThan(anchoEnEm('10000'))
  })
  it('nunca da cero, para no dividir por cero', () => {
    expect(anchoEnEm('')).toBeGreaterThan(0)
  })
})
