import { describe, expect, it } from 'vitest'
import { cuandoDice, enUnaHora, paraManana, tocan } from './recordatorios'

const ahora = new Date(2026, 11, 31, 23, 30)
const r = (fecha, hora = null) => ({ id: 1, texto: 'x', fecha, hora })

describe('recordatorios', () => {
  it('avisa a la hora, y sin hora desde que empieza el día', () => {
    expect(tocan([r('2026-12-31', '23:30'), r('2026-12-31', '23:31'), r('2026-12-31'), r('2027-01-01'), r('2026-12-30', '23:59')], ahora)).toHaveLength(3)
  })
  it('dice cuándo es', () => {
    expect(cuandoDice(r('2026-12-31', '15:05'), ahora)).toBe('Hoy, 3:05 pm')
    expect(cuandoDice(r('2027-01-01', '00:00'), ahora)).toBe('Mañana, 12:00 am')
    expect(cuandoDice(r('2026-12-30'), ahora)).toBe('Ayer')
    expect(cuandoDice(r('2027-01-08'), ahora)).toMatch(/^Viernes.*8 de enero.*2027$/)
  })
  it('aplaza pasando de día, de mes y de año', () => {
    expect(enUnaHora(ahora)).toEqual({ hacer: 'aplazar', fecha: '2027-01-01', hora: '00:30' })
    expect(paraManana(r('2026-12-31', '15:00'), ahora)).toEqual({ hacer: 'aplazar', fecha: '2027-01-01', hora: '15:00' })
    expect(paraManana(r('2026-12-31'), ahora).hora).toBeNull()
  })
})
