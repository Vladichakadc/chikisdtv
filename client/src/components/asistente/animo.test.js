import { describe, expect, it } from 'vitest'
import { CANSA_MIN, CON_MOTIVO, OFICIOS, PAUSA_MS, SIENTE, actividad, alSaludar, animoDe, caraDeDato, oficiosDe, sentir, sumarRato } from './animo'
import { CARAS } from './Chiki'
import { CARAS_TRABAJO, EMOCIONES, HERRAMIENTAS } from './herramientasChiki'

const a = (h, m = 0) => new Date(2026, 11, 29, h, m)

describe('el ánimo de Chiki', () => {
  it('hambre a la hora de comer, hasta que le den', () => {
    for (const h of [7, 12, 13, 19, 20]) expect(animoDe({ ahora: a(h) })).toBe('hambre')
    for (const h of [6, 9, 11, 14, 17, 21]) expect(animoDe({ ahora: a(h) })).toBe('normal')
    expect(animoDe({ ahora: a(13), comio: '2026-12-29_almuerzo' })).toBe('normal')
    expect(animoDe({ ahora: a(19), comio: '2026-12-29_almuerzo' })).toBe('hambre')
    expect(animoDe({ ahora: a(13), comio: '2026-12-28_almuerzo' })).toBe('hambre')
  })
  it('sueño de noche y cansancio si llevan mucho', () => {
    for (const h of [22, 23, 0, 4]) expect(animoDe({ ahora: a(h), minutos: 200 })).toBe('sueno')
    expect(animoDe({ ahora: a(16), minutos: CANSA_MIN })).toBe('cansado')
    expect(animoDe({ ahora: a(16), minutos: CANSA_MIN - 1 })).toBe('normal')
  })
  it('el rato solo suma si lo usan, y una pausa lo descansa', () => {
    const r = sumarRato({ minutos: 50, visto: 1000 }, { ahora: 61000, activo: true })
    expect(r).toEqual({ minutos: 51, visto: 61000 })
    expect(sumarRato(r, { ahora: 121000, activo: false })).toEqual(r)
    expect(sumarRato(r, { ahora: 61001 + PAUSA_MS, activo: true }).minutos).toBe(0)
    expect(sumarRato(null, { ahora: 5, activo: true })).toEqual({ minutos: 0, visto: 5 })
  })
  it('siempre hace algo y no repite lo anterior', () => {
    for (const animo of ['normal', 'hambre', 'sueno', 'cansado']) for (const r of [0, 0.4, 0.999]) {
      const x = actividad(animo, 'juega', '/admin', () => r)
      expect(x).toBeTruthy(); expect(x).not.toBe('juega')
    }
  })
  it('todo lo que hace está dibujado', () => {
    expect(Object.keys(HERRAMIENTAS).sort()).toEqual([...OFICIOS, ...CON_MOTIVO].sort())
    expect(Object.keys(EMOCIONES).sort()).toEqual([...SIENTE].sort())
    for (const h of Object.values(HERRAMIENTAS)) expect(CARAS[h.cara] || CARAS_TRABAJO[h.cara]).toBeTruthy()
    const hace = new Set()
    for (const animo of ['normal', 'hambre', 'sueno', 'cansado']) for (const ruta of ['/admin', '/admin/fallas', '/admin/payments']) for (let i = 0; i < 400; i++) hace.add(actividad(animo, null, ruta))
    for (let i = 0; i < 40; i++) hace.add(alSaludar())
    expect([...hace].filter(x => !CARAS[x] && !HERRAMIENTAS[x])).toEqual([])
    for (const x of CON_MOTIVO) expect(hace.has(x)).toBe(false)
    expect(hace.size).toBeGreaterThan(25)
  })
  it('trabaja en lo de la página, y no celebra un problema', () => {
    expect(oficiosDe('/admin/fallas')).toContain('monitorea')
    expect(oficiosDe('/admin/payments')).toContain('cuenta')
    expect(oficiosDe('/admin/analisis-bajas')).toContain('busca')
    expect(caraDeDato({ clave: 'hoy_ventas_altas', texto: 'x', buena: true })).toBe('orgulloso')
    expect(caraDeDato({ clave: 'hoy_fallas', texto: 'Resolver fallas: 7 abiertas.' })).toBe('sirena')
    expect(caraDeDato({ clave: 'hoy_bajas', texto: 'Más bajas de lo normal.' })).toBe('nervioso')
    expect(caraDeDato({ clave: 'dato_libres', texto: 'Hay 3 libres.' })).toBeUndefined()
  })
  it('lo cuenta con algo para hacer', () => {
    expect(sentir('hambre', { ahora: a(12, 30) })).toMatchObject({ clave: 'animo_almuerzo', accion: 'comer', texto: 'Me dio hambre. ¿Ya almorzaste?' })
    expect(sentir('cansado', { minutos: 95 }).texto).toContain('hora y media')
    expect(sentir('cansado', { minutos: 185 }).texto).toContain('3 horas')
    expect(sentir('normal', { ahora: a(15) }).accion).toBe('jugar')
  })
})
