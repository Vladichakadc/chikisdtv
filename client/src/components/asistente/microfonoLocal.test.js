import { describe, expect, it } from 'vitest'
import { crearOido, esSegura } from './microfonoLocal'

const p = (...confs) => confs.map(conf => ({ conf }))
describe('micrófono dentro del equipo', () => {
  it('solo confía en las frases del negocio cuando de verdad encajan', () => {
    expect(esSegura({ texto: 'cuáles son mis gastos fijos', palabras: p(0.99, 0.99, 1, 0.87, 1) })).toBe(true)
    // "¿qué clientes viven en Medellín?" forzado a palabras del negocio
    expect(esSegura({ texto: 'de sin qué clientes en eme', palabras: p(0.9, 0.48, 1, 1, 0.9, 0.7) })).toBe(false)
    expect(esSegura({ texto: 'quién [unk] hoy', palabras: p(1, 1, 1) })).toBe(false)
    expect(esSegura({ texto: '', palabras: [] })).toBe(false)
  })
  it('distingue una voz del ruido de fondo, también en un lugar ruidoso', () => {
    const trozo = (v) => new Float32Array(4096).fill(v)
    for (const fondo of [0.001, 0.015]) {
      const oido = crearOido()
      for (let i = 0; i < 40; i++) oido(trozo(fondo))
      expect(oido(trozo(fondo))).toBe(false)
      expect(oido(trozo(0.12))).toBe(false) // un golpe
      expect(oido(trozo(0.12))).toBe(true)
      expect(oido(trozo(fondo))).toBe(false)
    }
  })
})
