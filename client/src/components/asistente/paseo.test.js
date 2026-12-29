import { describe, expect, it } from 'vitest'
import { acotar, cosaPara, destino, duracion, espera, puedeHablar, siguiente } from './paseo'

describe('el paseo de Chiki', () => {
  it('camina a un punto dentro del piso y lejos de donde está', () => {
    for (const x of [0, 40, 300, 600]) for (const r of [0, 0.3, 0.7, 0.999]) {
      const d = destino(x, 0, 600, () => r)
      expect(d).toBeGreaterThanOrEqual(0); expect(d).toBeLessThanOrEqual(600)
      expect(Math.abs(d - x)).toBeGreaterThanOrEqual(110)
    }
  })
  it('en un espacio angosto va al otro lado, y si no cabe se queda', () => {
    expect(destino(80, 0, 150)).toBe(0)
    expect(destino(60, 0, 150)).toBe(150)
    expect(destino(10, 0, 90)).toBeNull()
    expect(acotar(500, 0, 90)).toBe(90)
    expect(acotar(5, 20, 10)).toBe(20)
  })
  it('tarda según la distancia', () => { expect(duracion(0, 620)).toBe(10000); expect(duracion(620, 0)).toBe(10000) })
})

describe('cuándo habla', () => {
  const libre = { visible: true, escribiendo: false, ventana: false, ultimaTecla: 0, ahora: 100000 }
  it('nunca mientras escriben, con una ventana abierta o en otra pestaña', () => {
    expect(puedeHablar(libre)).toBe(true)
    for (const x of [{ visible: false }, { escribiendo: true }, { ventana: true }, { ultimaTecla: 95000 }]) expect(puedeHablar({ ...libre, ...x })).toBe(false)
  })
  it('si lo cierran espera cada vez más, con un tope', () => {
    expect(espera(1)).toBe(2 * espera(0))
    expect(espera(20)).toBe(40 * 60000)
    expect(espera(0, true)).toBeLessThan(espera(0))
  })
  it('alterna temas y no repite', () => {
    const l = [{ clave: 'a', tipo: 'dato' }, { clave: 'b', tipo: 'dato' }, { clave: 'c', tipo: 'clima' }, { clave: 'd', tipo: 'tip' }]
    const orden = []; let tipo
    for (let c; (c = siguiente(l, orden, tipo));) { orden.push(c.clave); tipo = c.tipo }
    expect(orden).toEqual(['a', 'c', 'd', 'b'])
  })
  it('saca lo que va con el tema', () => {
    expect(cosaPara({ tipo: 'clima', cielo: 'lluvia' })).toBe('paraguas')
    expect(cosaPara({ tipo: 'clima', cielo: 'nubes' })).toBeUndefined()
    expect(cosaPara({ tipo: 'hora' })).toBe('reloj')
  })
})
