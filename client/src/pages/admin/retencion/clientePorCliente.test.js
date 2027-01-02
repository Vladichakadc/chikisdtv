import { expect, it } from 'vitest'
import { graficaClientes, sumarMes } from './clientePorCliente'

const c = (sigue, activo, hasta, meses, extra = {}) => ({ sigue, activo, hasta, meses, plan: 'Plan Anual', tipo: 'Final', pais: 'Colombia', ...extra })
const idos = [c(false, '2024-01', '2024-06', 6), c(false, '2026-01', '2026-11', 11, { pais: 'Honduras' }), c(false, '2026-05', '2026-12', 8)]
const siguen = [c(true, '2026-12', '2027-01', 2), c(true, '2026-12', '2028-01', 2)]
const suma = (g) => g.datos.reduce((s, d) => s + d.clientes, 0)

it('meses: cruza el cambio de año en los dos sentidos', () => {
  expect([sumarMes('2026-12', 1), sumarMes('2027-01', -1), sumarMes('2027-01', -11)]).toEqual(['2027-01', '2026-12', '2026-02'])
})

it('los que se fueron: el mes en que se fueron, hasta el mes en curso, y dice cuántos quedan por fuera', () => {
  const g = graficaClientes(idos, 'mes', ['idos'], '2027-01')
  expect(g.datos).toHaveLength(12)
  expect(g.datos.slice(-2).map(d => [d.nombre, d['Se fueron']])).toEqual([['2026-12', 1], ['2027-01', 1]])
  expect(g.nota).toContain('1 se fue antes')
})

it('los que siguen: hasta cuándo tienen pagado; todos: cuándo activaron', () => {
  const g = graficaClientes(siguen, 'mes', ['siguen'], '2027-01')
  expect([g.datos[0].nombre, g.datos.at(-1).nombre, suma(g)]).toEqual(['2027-01', '2028-01', 2])
  const t = graficaClientes([...idos, ...siguen], 'mes', [], '2027-01')
  expect(t.datos.find(d => d.nombre === '2026-12')).toMatchObject({ Siguen: 2, 'Se fueron': 0 })
  expect(t.nota).toContain('2 activaron antes')
})

it('las demás vistas suman siempre a todos los de la lista', () => {
  for (const v of ['tiempo', 'plan', 'tipo', 'pais']) expect(suma(graficaClientes([...idos, ...siguen], v, [], '2027-01'))).toBe(5)
  expect(graficaClientes(idos, 'pais', ['idos'], '2027-01').datos[0]).toMatchObject({ nombre: 'Colombia', 'Se fueron': 2 })
  for (const v of ['mes', 'tiempo', 'plan']) expect(graficaClientes([], v, [], '2027-01').datos).toEqual([])
})
