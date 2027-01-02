import { expect, it } from 'vitest'
import { coincide, unificarNombres } from './equipos'

it('un equipo escrito de varias formas queda con la más usada', () => {
  const nombre = unificarNombres(['Fire TV 4K MAX', 'Fire TV 4K MAX', 'fire tv 4kmax ', 'FireTV Stick 4K Max', 'ONN'], 'Sin referencia')
  expect(['fire tv 4kmax', 'FireTV Stick 4K Max', ' onn'].map(nombre)).toEqual(['Fire TV 4K MAX', 'Fire TV 4K MAX', 'ONN'])
  expect([null, '', ' - '].map(nombre)).toEqual(Array(3).fill('Sin referencia'))
})

it('busca por palabras, sin tildes ni orden, y los seriales sin separadores', () => {
  const datos = ['Ana', 'Ramírez Rojas', 'G070-VM12 3456', null, 101]
  for (const q of ['', 'ana rojas', 'ramirez ana', 'g070vm123456', 'VM12 3456', '101']) expect(coincide(datos, q)).toBe(true)
  for (const q of ['ana gil', 'g071']) expect(coincide(datos, q)).toBe(false)
})
