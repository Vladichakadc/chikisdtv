import { expect, test } from 'vitest'
import { colorDia, lecturaCalendario, moverMes, semanas } from './calendario'

const mes = (ym, n, vencen = {}) => ({ mes: ym, hoy: '2027-01-15', dias: Array.from({ length: n }, (_, i) => ({ fecha: `${ym}-${String(i + 1).padStart(2, '0')}`, vencen: Array(vencen[i + 1] || 0).fill({}), ingresos: 0, pagos: [], fallas: [] })) })
test('el calendario empieza en lunes y no pierde días', () => {
  const s = semanas(mes('2027-01', 31).dias) // el 1 es viernes
  expect(s.every(x => x.length === 7)).toBe(true)
  expect(s[0].findIndex(Boolean)).toBe(4)
  expect(s.flat().filter(Boolean)).toHaveLength(31)
  expect(semanas(mes('2027-02', 28).dias)).toHaveLength(4)
  expect([moverMes('2027-01', -1), moverMes('2026-12', 1)]).toEqual(['2026-12', '2027-01'])
})
test('la lectura dice el día con más, los empates y lo de la semana', () => {
  expect(lecturaCalendario(mes('2027-01', 31, { 10: 3, 16: 2, 21: 1 }), 'vencen')).toBe('El día con más es el domingo 10 de enero: 3 planes vencen. De hoy en 7 días vencen 3 planes.')
  expect(lecturaCalendario(mes('2027-02', 28, { 1: 2, 5: 2 }), 'vencen')).toBe('Hay 2 días empatados con más: 2 planes vencen en cada uno.')
  expect(lecturaCalendario(mes('2027-02', 28), 'pagos')).toMatch(/^No hay pagos en/)
})
test('sin casos no se pinta, y sobre fondo oscuro el texto es blanco', () => {
  expect(colorDia(0, 5, '1,2,3').background).toBe('#f8fafc')
  expect([colorDia(5, 5, '1,2,3').color, colorDia(1, 5, '1,2,3').color]).toEqual(['#fff', '#0f172a'])
})
