import { describe, it, expect } from 'vitest'
import { FILTROS_VACIOS, aParametros, conPeriodo } from './FiltrosPagos'

describe('período de los filtros de pagos', () => {
  it('elegir un año o un mes pasa a período personalizado', () => {
    const f = conPeriodo(FILTROS_VACIOS, { anios: ['2026'] })
    expect(aParametros(f)).toEqual({ periodo: 'personalizado', anios: '2026' })
    expect(aParametros(conPeriodo(f, { meses: [3, 4] }))).toEqual({ periodo: 'personalizado', anios: '2026', meses: '3,4' })
  })
  it('al quitar el año y el mes vuelve a los últimos 12 meses', () => {
    expect(conPeriodo(conPeriodo(FILTROS_VACIOS, { anios: ['2026'] }), { anios: [] })).toEqual(FILTROS_VACIOS)
  })
})
