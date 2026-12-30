import { describe, expect, it } from 'vitest'
import { compartirImagen, conLimite, letrasNecesarias, puedeCompartir } from './imagen'

const cara = (f, g, url, rango) => `@font-face { font-family: '${f}'; font-style: normal; font-weight: ${g}; src: url(${url}) format('woff2'); unicode-range: ${rango}; }`
const LATIN = 'U+0000-00FF, U+0131, U+20AC', CIRILICO = 'U+0301, U+0400-045F'

describe('imagen del comprobante', () => {
  it('incrusta un solo archivo por letra: ni otros alfabetos ni uno por grosor', () => {
    const css = [400, 700, 800].flatMap(g => [cara('Plus Jakarta Sans', g, 'https://f/cir.woff2', CIRILICO), cara('Plus Jakarta Sans', g, 'https://f/lat.woff2', LATIN)]).join('\n') + cara('Barlow', 400, 'https://f/b.woff2', LATIN)
    expect(letrasNecesarias(css, ['Plus Jakarta Sans', 'Inter'])).toEqual([{ familia: 'Plus Jakarta Sans', url: 'https://f/lat.woff2', min: 400, max: 800 }])
  })
  it('nada se queda esperando para siempre', async () => {
    await expect(conLimite(new Promise(() => {}), 10, 'se demoró')).rejects.toThrow('se demoró')
    await expect(conLimite(Promise.resolve(1), 50, 'x')).resolves.toBe(1)
  })
  it('si el celular no abre la hoja de compartir, ofrece guardarla', async () => {
    const con = (share) => compartirImagen(new Blob(['x']), 'a.png', 't', { share })
    const falla = (name) => () => Promise.reject(Object.assign(new Error(name), { name }))
    expect(await con(() => Promise.resolve())).toBe('enviada')
    expect(await con(falla('AbortError'))).toBe('cancelada')
    // Así contesta el iPhone cuando la hoja anterior nunca avisó que terminó
    expect(await con(falla('InvalidStateError'))).toBe('guardar')
    expect(await con(falla('NotAllowedError'))).toBe('guardar')
    expect(puedeCompartir({})).toBe(false)
  })
})
