import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LISTO, avance, esJalon, hayVersionNueva, sePuede } from './jalar'

const nodo = (tagName, extra = {}) => ({ tagName, scrollTop: 0, position: 'static', getAttribute: () => null, ...extra })
const cadena = (...l) => { l.forEach((n, i) => { n.parentElement = l[i + 1] || null }); return l[0] }
const estilo = (e) => ({ position: e.position })

describe('bajar para actualizar', () => {
  beforeEach(() => { vi.stubGlobal('document', { activeElement: { tagName: 'BODY' }, scripts: [{ src: 'https://x/assets/index-abc_1.js' }] }) })
  afterEach(() => vi.unstubAllGlobals())

  it('exige bajar de verdad y tiene tope', () => {
    expect(avance(-20)).toBe(0)
    expect(avance(60)).toBeLessThan(LISTO)
    expect(avance(160)).toBeGreaterThanOrEqual(LISTO)
    expect(avance(2000)).toBe(110)
  })
  it('distingue bajar de moverse de lado o subir', () => {
    expect(esJalon(2, 3)).toBeNull()
    expect(esJalon(5, 40)).toBe(true)
    expect(esJalon(40, 30)).toBe(false)
    expect(esJalon(0, -30)).toBe(false)
  })
  it('no se activa en ventanas, listas desplazadas ni campos', () => {
    const area = nodo('DIV')
    expect(sePuede(cadena(nodo('P'), nodo('DIV'), area), area, estilo)).toBe(true)
    expect(sePuede(cadena(nodo('P'), nodo('DIV', { position: 'fixed' }), area), area, estilo)).toBe(false)
    expect(sePuede(cadena(nodo('P'), nodo('DIV', { scrollTop: 12 }), area), area, estilo)).toBe(false)
    expect(sePuede(cadena(nodo('INPUT'), area), area, estilo)).toBe(false)
    document.activeElement = { tagName: 'INPUT' }
    expect(sePuede(cadena(nodo('P'), area), area, estilo)).toBe(false)
  })
  it('nota la versión nueva, y sin internet no', async () => {
    const con = (js) => vi.stubGlobal('fetch', async () => ({ ok: true, text: async () => `<script src="/assets/${js}">` }))
    con('index-abc_1.js'); expect(await hayVersionNueva()).toBe(false)
    con('index-xyz.js'); expect(await hayVersionNueva()).toBe(true)
    vi.stubGlobal('fetch', async () => { throw new Error('sin red') }); expect(await hayVersionNueva()).toBe(false)
  })
})
