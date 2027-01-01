import { expect, test } from 'vitest'
import { lecturaCasos, siguiente } from './arbolCasos'

const g = (valor, casos, pct) => ({ valor, casos, pct })
const d = { niveles: [{ valor: 'Todas las bajas', casos: 10 }, { valor: 'Colombia', casos: 8 }], dimensiones: [{ clave: 'equipo', nombre: 'Equipo', grupos: [g('Sin anotar', 5, 62.5), g('ONN', 3, 37.5)] }, { clave: 'motivo', nombre: 'Motivo', grupos: [g('Precio', 6, 75), g('Viaje', 2, 25)] }] }
test('lo que no está anotado no es un hallazgo: se dice aparte', () => {
  const l = lecturaCasos(d, 'equipo', 'bajas')
  expect(l.titulo).toBe('8 bajas en Colombia')
  expect(l.detalle).toBe('Por equipo, lo que más pesa es ONN: 3 de 8 (37,5%). A 5 les falta ese dato.')
})
test('al abrir un grupo sigue con el dato que más concentra', () => {
  expect(siguiente(d.dimensiones, 'pais')).toBe('motivo')
  expect(siguiente(d.dimensiones, 'equipo')).toBe('equipo')
  expect(siguiente([], 'pais')).toBeNull()
})
