import { expect, test } from 'vitest'
import { estadoRespaldo, nombreDia, tamano } from './estadoRespaldo'

const hoy = '2026-12-25'
const con = (fecha, error = null) => estadoRespaldo({ hoy, error, copias: fecha ? [{ fecha }] : [] })

test('al día con la copia de hoy o de ayer; avisa si falta, falla o está vieja', () => {
  expect(con(hoy)).toEqual({ bien: true, texto: 'Copia automática al día. Última: hoy.' })
  expect(con('2026-12-24').bien).toBe(true)
  expect(con('2026-12-20')).toMatchObject({ bien: false, texto: expect.stringContaining('del 20 de diciembre de 2026') })
  expect(con('2026-12-24', 'no hay espacio suficiente en el disco').texto).toMatch(/falló: no hay espacio.*es de ayer/)
  expect(con(null).texto).toContain('Todavía no hay copias')
})

test('nombres y tamaños', () => {
  expect([nombreDia(hoy, hoy), nombreDia('2026-12-24', hoy)]).toEqual(['Hoy', 'Ayer'])
  expect([tamano(300), tamano(2 * 1048576)]).toEqual(['1 KB', '2,0 MB'])
})
