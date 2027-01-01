import { expect, test } from 'vitest'
import { escalones, lecturaCascada } from './cascada'

const m = (mes, inicial, llegan, vuelven, seVan, mas) => ({ mes, inicial, llegan, vuelven, seVan, final: inicial + llegan + vuelven - seVan, ...mas })
const meses = [m('2026-11', 10, 4, 0, 1), m('2026-12', 13, 2, 1, 6), m('2027-01', 10, 1, 0, 0, { parcial: true, porRenovar: 3 })]
test('los escalones empatan uno con otro, en un mes y en varios', () => {
  for (const p of ['mes', 'cerrado', 'tres', 'doce']) {
    const e = escalones(meses, p)
    expect(e.final).toBe(e.inicial + e.llegan + e.vuelven - e.seVan)
    expect(e.pasos[3].tramo).toEqual([e.final, e.inicial + e.llegan + e.vuelven])
  }
  expect(escalones(meses, 'tres')).toMatchObject({ inicial: 10, llegan: 7, vuelven: 1, seVan: 7, final: 11 })
  expect(escalones([], 'mes')).toBeNull()
})
test('la lectura dice si ganó o perdió y a cuántos les falta renovar', () => {
  expect(lecturaCascada(escalones(meses, 'cerrado')).titulo).toMatch(/^Perdiste 3 clientes en diciembre 2026$/)
  const l = lecturaCascada(escalones(meses, 'mes'))
  expect(l.titulo).toMatch(/^Ganaste 1 cliente en enero 2027, hasta hoy$/)
  expect(l.detalle).toContain('A 3 clientes todavía les toca renovar')
})
