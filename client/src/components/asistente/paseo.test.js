import { describe, expect, it } from 'vitest'
import { AL_LLEGAR_MS, ENTRE_PAGINAS_MS, aburre, acotar, anotarGusto, cosaPara, cuando, destino, duracion, espera, lanzar, leerGustos, porQueQuieto, puedeHablar, siguiente } from './paseo'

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
  it('lo de la página abierta va primero, y deja para el final lo que siempre cierran', () => {
    const l = [{ clave: 'a', tipo: 'dato' }, { clave: 'b', tipo: 'tip' }, { clave: 'p', tipo: 'pagina' }]
    expect(siguiente(l, [], 'dato').clave).toBe('p')
    const gustos = { pagina: { cerro: 3 }, dato: { cerro: 4, abrio: 1 } }
    expect(siguiente(l, [], null, gustos).clave).toBe('a')
    expect(siguiente(l, ['a', 'b'], null, gustos).clave).toBe('p')
    expect([aburre(), aburre({ cerro: 2 }), aburre({ cerro: 3 }), aburre({ cerro: 4, abrio: 1 })]).toEqual([false, false, true, false])
  })
  it('si siente algo lo dice primero, pero no dos veces seguidas', () => {
    const l = [{ clave: 'p', tipo: 'pagina' }, { clave: 'h', tipo: 'animo', accion: 'comer' }], juego = { clave: 'j', tipo: 'animo', accion: 'jugar' }
    expect(siguiente(l, [], 'dato').clave).toBe('h')
    expect(siguiente(l, [], 'animo').clave).toBe('p')
    expect(siguiente([l[0], juego], [], 'dato').clave).toBe('p')
  })
  it('en una página nueva habla antes, pero nunca de seguido', () => {
    const ahora = 1e9, base = { cierres: 0, ahora }
    expect(cuando({ ...base, hablo: 0, paginaNueva: true })).toBe(AL_LLEGAR_MS)
    expect(cuando({ ...base, hablo: ahora, paginaNueva: true })).toBe(ENTRE_PAGINAS_MS)
    expect(cuando({ ...base, hablo: ahora - 10 * 60000, paginaNueva: true })).toBe(AL_LLEGAR_MS)
    expect(cuando({ ...base, hablo: ahora, paginaNueva: false })).toBe(espera(0))
    expect(cuando({ ...base, hablo: 0, paginaNueva: false })).toBe(espera(0, true))
    expect(cuando({ ...base, cierres: 2, hablo: ahora, paginaNueva: true })).toBe(4 * ENTRE_PAGINAS_MS)
  })
  it('recuerda qué temas interesan, por dos semanas y sin guardar lo dicho', () => {
    const datos = new Map(), antes = globalThis.localStorage
    globalThis.localStorage = { getItem: (k) => datos.get(k) ?? null, setItem: (k, v) => datos.set(k, v) }
    try {
      const t = 1e12
      anotarGusto('tip', 'cerro', t); anotarGusto('tip', 'cerro', t); anotarGusto('dato', 'abrio', t); anotarGusto('saludo', 'cerro', t)
      expect(leerGustos(t)).toEqual({ tip: { cerro: 2 }, dato: { abrio: 1 } })
      expect(leerGustos(t + 15 * 24 * 3600000)).toEqual({})
    } finally { globalThis.localStorage = antes }
  })
  it('si está quieto dice por qué, hasta que le contesten', () => {
    expect(porQueQuieto({ reduce: true, mueve: null, camina: true })).toBe('equipo')
    expect(porQueQuieto({ reduce: false, mueve: null, camina: false })).toBe('pedido')
    for (const x of [{ reduce: false, mueve: null, camina: true }, { reduce: true, mueve: 'si', camina: true }, { reduce: true, mueve: 'no', camina: true }]) expect(porQueQuieto(x)).toBeNull()
  })
  it('lanzado sigue por el impulso, sin salirse', () => {
    expect(lanzar(100, 1, 0, 800)).toBe(320)
    expect([lanzar(100, -5, 0, 800), lanzar(700, 9, 0, 800), lanzar(100, undefined, 0, 800)]).toEqual([0, 800, 100])
  })
  it('saca lo que va con el tema', () => {
    expect(cosaPara({ tipo: 'clima', cielo: 'lluvia' })).toBe('paraguas')
    expect(cosaPara({ tipo: 'clima', cielo: 'nubes' })).toBeUndefined()
    expect(cosaPara({ tipo: 'hora' })).toBe('reloj')
  })
})
