import { expect, it } from 'vitest'
import { alternarMes, enCurso, esMalo, promedioDe } from './referencias'

const m = (mes, v, extra) => ({ mes, v, ...extra })
it('el promedio usa solo meses completos y pide al menos tres', () => {
  const datos = [m('2026-10', 100), m('2026-11', 200), m('2026-12', 0), m('2027-01', 9000)]
  expect(promedioDe(datos, 'v', '2027-01-02')).toBe(100)
  expect(promedioDe(datos.slice(1), 'v', '2027-01-02')).toBeNull()
  expect(promedioDe([m('2026-10', 100), m('2026-11', null), m('2026-12', 50), m('2026-09', 90)], 'v', '2027-01-02')).toBe(80)
  expect(enCurso(m('2026-10', 1, { parcial: true }), '2027-01-02')).toBe(true)
})
it('de qué lado del promedio es malo depende de la medida', () => {
  expect([esMalo(5, 10, 'abajo'), esMalo(5, 10, 'arriba'), esMalo(10, 10, 'abajo'), esMalo(5, null, 'abajo')]).toEqual([true, false, false, false])
})
it('tocar un mes lo elige y tocarlo otra vez lo quita, sin perder los demás filtros', () => {
  const f = alternarMes({ tipos: ['x'], anios: [], meses: [] }, '2026-03', String)
  expect(f).toEqual({ tipos: ['x'], anios: ['2026'], meses: ['3'] })
  expect(alternarMes(f, '2026-03', String)).toEqual({ tipos: ['x'], anios: [], meses: [] })
  expect(alternarMes(f, '2026-04', String).meses).toEqual(['4'])
})
