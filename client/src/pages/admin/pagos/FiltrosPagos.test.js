import { describe, it, expect } from 'vitest'
import { FILTROS_VACIOS, aParametros, conLinea, conPeriodo, filtrosActivos } from './FiltrosPagos'

describe('línea de negocio', () => {
  it('abre con las dos y no manda nada de más', () => {
    expect(filtrosActivos(FILTROS_VACIOS)).toBe(false)
    expect(aParametros(FILTROS_VACIOS)).toEqual({})
  })
  it('al cambiar de línea suelta el plan y el tipo de pago, y conserva lo demás', () => {
    const f = conLinea({ ...FILTROS_VACIOS, planes: ['Anual'], tipos: ['renovacion'], medios: ['Nequi'] }, 'equipos')
    expect(aParametros(f)).toEqual({ linea: 'equipos', medios: 'Nequi' })
    expect(filtrosActivos(f)).toBe(true)
  })
})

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
