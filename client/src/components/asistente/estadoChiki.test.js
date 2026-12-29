import { describe, expect, it } from 'vitest'
import { estadoChiki } from './estadoChiki'
import { reducir } from './conversacion'

const bot = (x) => ({ de: 'bot', texto: 'x', ...x })
describe('la cara de Chiki', () => {
  it('sigue lo que está pasando, por encima de la última respuesta', () => {
    const ultimo = bot({ intencion: 'deudas', filas: [{}] })
    expect(estadoChiki({ oyendo: 'espera', ultimo })).toBe('oye')
    expect(estadoChiki({ oyendo: 'entendiendo', ultimo })).toBe('piensa')
    expect(estadoChiki({ oyendo: false, ocupado: true, ultimo })).toBe('piensa')
    expect(estadoChiki({ oyendo: false, sonando: 2, ultimo })).toBe('habla')
  })
  it('se pone serio con lo urgente y los errores, y no celebra malas noticias', () => {
    expect(estadoChiki({ ultimo: bot({ intencion: 'vencidas', filas: [{}] }) })).toBe('alerta')
    expect(estadoChiki({ ultimo: bot({ intencion: 'vencidas', filas: [] }) })).toBe('reposo')
    expect(estadoChiki({ ultimo: bot({ error: true }) })).toBe('alerta')
    expect(estadoChiki({ ultimo: bot({ intencion: 'bajas', filas: [{}] }) })).toBe('reposo')
  })
  it('baila o se duerme solo si no está haciendo otra cosa', () => {
    expect(estadoChiki({ saludando: true })).toBe('baila')
    expect(estadoChiki({ sonando: 0 })).toBe('baila')
    expect(estadoChiki({ ultimo: bot({ intencion: 'baila' }) })).toBe('baila')
    expect(estadoChiki({ sonando: 0, oyendo: 'espera' })).toBe('oye')
    expect(estadoChiki({ dormido: true, ultimo: bot({}) })).toBe('duerme')
    expect(estadoChiki({ saludando: true, dormido: true, ocupado: true })).toBe('piensa')
  })
  it('solo se alegra si algo quedó guardado, no al cancelar', () => {
    const tras = (extra) => reducir([], { tipo: 'resuelta', id: 'a', texto: 'x', ...extra }).at(-1)
    expect(estadoChiki({ ultimo: tras({ hecho: true }) })).toBe('bien')
    expect(estadoChiki({ ultimo: tras({ hecho: false }) })).toBe('reposo')
    expect(estadoChiki({ ultimo: tras({ error: true }) })).toBe('alerta')
  })
})
