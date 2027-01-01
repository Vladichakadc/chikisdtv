import { describe, expect, test } from 'vitest'
import { notaParte, sumaDe, total } from './totales'

describe('totales de las gráficas', () => {
  test('suma aunque falten datos y no muestra un total vacío', () => {
    expect(sumaDe([{ a: 2 }, { a: null }, {}, { a: '3' }], 'a')).toBe(5)
    expect(sumaDe(undefined, 'a')).toBe(0)
    expect(total(0, String)).toEqual([])
    expect(total(NaN, String)).toEqual([])
    expect(total(-5, String, 'Ganancia')).toEqual([['Ganancia', '-5']]) // una pérdida sí se muestra
  })
  test('avisa solo si la gráfica muestra menos de lo que suma', () => {
    expect(notaParte(12, 12)).toBe('')
    expect(notaParte(12, 30)).toBe(' Se ven los últimos 12 meses; el total incluye los 30.')
  })
})
