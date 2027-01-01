import { expect, test } from 'vitest'
import { lecturaCasos, siguiente } from './arbolCasos'

const g = (valor, casos, pct) => ({ valor, casos, pct })
const d = { niveles: [{ valor: 'Todas las bajas', casos: 10 }, { valor: 'Colombia', casos: 8 }], dimensiones: [{ clave: 'equipo', nombre: 'Equipo', grupos: [g('Sin anotar', 5, 62.5), g('ONN', 3, 37.5)] }, { clave: 'motivo', nombre: 'Motivo', grupos: [g('Precio', 6, 75), g('Viaje', 2, 25)] }] }
test('lo que no está anotado no es un hallazgo: se dice aparte', () => {
  const l = lecturaCasos(d, 'equipo', 'bajas')
  expect(l.titulo).toBe('8 bajas en Colombia')
  expect(l.detalle).toBe('Lo que más pesa es ONN: 3 de 8 (37,5%). A 5 les falta ese dato.')
  // «Sin señal» es una falla, no un dato que falte; y un empate se dice
  const f = (...grupos) => lecturaCasos({ niveles: [{ valor: 'x', casos: 10 }], dimensiones: [{ clave: 'tipo', nombre: 'Qué pasó', grupos }] }, 'tipo', 'fallas').detalle
  expect(f(g('Sin señal', 6, 60), g('Se congela', 4, 40))).toBe('Lo que más pesa es Sin señal: 6 de 10 (60%).')
  expect(f(g('Sin señal', 5, 50), g('Se congela', 5, 50))).toBe('Sin señal y Se congela empatan: 5 cada uno, de 10.')
})
test('al abrir un grupo sigue con el dato que más concentra', () => {
  expect(siguiente(d.dimensiones, 'pais')).toBe('motivo')
  expect(siguiente(d.dimensiones, 'equipo')).toBe('equipo')
  expect(siguiente([], 'pais')).toBeNull()
})
