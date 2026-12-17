import { describe, it, expect } from 'vitest'
import { errorEdicion, fechaValida } from './validarEdicion'

const ROW = { pantallas: 1, duracionPlan: 6, inicioReal: '2026-01-31', duracionReal: '2026-07-31', debe: false, montoDebe: null }

describe('Editar pantalla: validaciones', () => {
  it('sin cambios no hay error, aunque el registro traiga datos viejos', () => {
    expect(errorEdicion({ ...ROW }, ROW)).toBe(null)
    const viejo = { ...ROW, pantallas: 0 }
    expect(errorEdicion({ ...viejo }, viejo)).toBe(null)
  })
  it('pantallas, meses y deuda', () => {
    expect(errorEdicion({ ...ROW, pantallas: '0' }, ROW)).toMatch(/pantallas/)
    expect(errorEdicion({ ...ROW, pantallas: '1.5' }, ROW)).toMatch(/pantallas/)
    expect(errorEdicion({ ...ROW, duracionPlan: '-3' }, ROW)).toMatch(/duración/)
    expect(errorEdicion({ ...ROW, debe: true, montoDebe: '-5000' }, ROW)).toMatch(/COP/)
    expect(errorEdicion({ ...ROW, debe: true, montoDebe: '15000' }, ROW)).toBe(null)
  })
  it('fechas reales y fin no anterior al inicio', () => {
    expect(errorEdicion({ ...ROW, inicioReal: '2026-02-30' }, ROW)).toMatch(/inicio/)
    expect(errorEdicion({ ...ROW, duracionReal: '2026-01-01' }, ROW)).toMatch(/anterior/)
    expect(fechaValida('2028-02-29')).toBe(true)
    expect(fechaValida('2027-02-29')).toBe(false)
  })
})
