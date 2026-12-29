import { describe, expect, it } from 'vitest'
import { avisoColombia, nombreDePila, parteDelDia, pendientesDe, saludoDe, tocaSaludar, yaSaludo } from './saludo'

const HN = 'America/Tegucigalpa', CO = 'America/Bogota', ES = 'Europe/Madrid'
const a = (iso) => new Date(iso)
const limpio = (t) => t?.replace(/[\u00a0\u202f]/g, ' ')

describe('saludo de Chiki', () => {
  it('usa el nombre de la cuenta, y en la cuenta genérica el del dueño', () => {
    expect(nombreDePila('Laura Gómez')).toBe('Laura')
    for (const n of ['Administrador', 'admin', '', null]) expect(nombreDePila(n)).toBe('Vladimir')
  })
  it('sigue la hora del equipo, no la de Colombia', () => {
    // 11:30 a. m. en Honduras son las 12:30 p. m. en Colombia
    const t = a('2026-12-29T17:30:00Z')
    expect(saludoDe('Vladimir', t, HN)).toBe('Buenos días, Vladimir.')
    expect(saludoDe('Vladimir', t, CO)).toBe('Buenas tardes, Vladimir.')
    expect(['05:00', '11:59', '12:00', '18:59', '19:00', '00:00', '04:59'].map(h => parteDelDia(a(`2026-12-29T${h}:00-06:00`), HN))).toEqual(['manana', 'manana', 'tarde', 'tarde', 'noche', 'noche', 'noche'])
  })
  it('avisa la hora de Colombia solo si es distinta, y el cambio de día', () => {
    const t = a('2026-12-29T02:18:00Z')
    expect(avisoColombia(t, CO)).toBeNull()
    expect(limpio(avisoColombia(t, HN))).toMatch(/^En Colombia son las 9:18 p/)
    expect(limpio(avisoColombia(a('2026-12-29T18:05:00Z'), HN))).toMatch(/^En Colombia es la 1:05 p/)
    expect(limpio(avisoColombia(a('2026-12-29T05:30:00Z'), HN))).toMatch(/^En Colombia ya es martes, 12:30 a/)
    expect(limpio(avisoColombia(a('2026-12-29T02:18:00Z'), ES))).toMatch(/^En Colombia todavía es lunes/)
  })
  it('cuenta los pendientes sin inventar si no hay dato', () => {
    expect(pendientesDe(undefined)).toBeNull()
    expect(pendientesDe({ clientes: 1 })).toBe('Tienes 1 cliente por contactar hoy.')
    expect(pendientesDe({ clientes: 0 })).toMatch(/No tienes/)
  })
  it('no repite en el mismo turno', () => {
    const m = new Map()
    globalThis.sessionStorage = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }
    const t = a('2026-12-29T15:00:00Z')
    expect(tocaSaludar(t, HN)).toBe(true)
    yaSaludo(t, HN)
    expect(tocaSaludar(a('2026-12-29T16:00:00Z'), HN)).toBe(false)
    expect(tocaSaludar(a('2026-12-29T20:00:00Z'), HN)).toBe(true)
    delete globalThis.sessionStorage
  })
})
