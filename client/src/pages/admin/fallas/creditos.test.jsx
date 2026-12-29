import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { AUTORES, Dibujo, creditos, fotosDe } from './DibujosGuia'
import { CONTROLES, EQUIPOS, conGuia, pasosNivel1 } from './nivel1'

const FOTOS = import.meta.glob('./fotos/*.webp', { eager: true, query: '?inline', import: 'default' })
const DE = { 'control-fire': 'fire', 'fire-tv-stick': 'fire', 'control-basico': 'control', 'control-microfono': 'control', 'cable-hdmi': 'cable', 'puertos-hdmi': 'puertos', router: 'router', 'tv-box': 'box', 'pila-aaa': 'pilas' }
const clave = new Map(Object.entries(FOTOS).map(([ruta, src]) => [src, DE[ruta.split('/').at(-1).replace('.webp', '')]]))
const unicos = (l) => [...new Set(l)].sort()

describe('créditos de las fotos', () => {
  it('cada paso nombra justo las fotos que muestra', () => {
    expect([...clave.values()].every(k => AUTORES[k])).toBe(true)
    const vistos = new Set()
    for (const tipo of conGuia) for (const [equipo] of EQUIPOS) for (const control of [undefined, ...CONTROLES.map(c => c[0])]) {
      for (const p of pasosNivel1(tipo, equipo, control)) {
        const id = p.escena + JSON.stringify(p.datos || {})
        if (vistos.has(id)) continue
        vistos.add(id)
        const html = renderToStaticMarkup(createElement(Dibujo, { escena: p.escena, datos: p.datos }))
        const dibuja = [...html.matchAll(/<image href="([^"]+)"/g)].map(m => clave.get(m[1].replaceAll('&amp;', '&')))
        expect([id, unicos(fotosDe(p))]).toEqual([id, unicos(dibuja)])
      }
    }
    expect(vistos.size).toBeGreaterThan(100)
  })
  it('sin fotos no hay crédito, y no se repite', () => {
    expect(creditos([{ escena: 'video' }])).toBe('')
    expect(creditos([{ escena: 'cable' }, { escena: 'control', datos: { tipo: 'fire' } }])).toBe('Fotos de Wikimedia Commons, recortadas y con marcas: Fire TV, JulianVilla26 (CC BY-SA 4.0)')
  })
})
