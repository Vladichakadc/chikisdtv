import { expect, test } from 'vitest'
import { lecturaRiesgo } from './riesgo'

const c = (nombre, nivel, alMes, razones = ['debe']) => ({ nombre, nivel, alMes, razones })
test('sin nadie en riesgo lo dice, en vez de un cero', () => {
  expect(lecturaRiesgo([]).titulo).toBe('Nadie muestra señales de irse hoy')
})
test('cuenta, suma lo que dejan al mes y dice por quién empezar y por qué', () => {
  const l = lecturaRiesgo([c('Ana Rojas', 'alto', 15000, ['venció hace 5 días y no ha renovado', 'debe']), c('Luis', 'medio', 10000)])
  expect(l.titulo).toBe('2 clientes podrían irse')
  expect(l.detalle).toBe('1 en riesgo alto. Entre todos dejan cerca de $25.000 al mes. Empieza por Ana Rojas: venció hace 5 días y no ha renovado, debe.')
  expect(lecturaRiesgo([c('Luis', 'medio', 0)]).detalle).toBe('Empieza por Luis: debe.')
})
