import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import { navSections } from '../layouts/navegacion'
import { mayorDe, moduloDe, parteDe, propsOrden, sumar } from './tabla'

const css = readFileSync(new URL('../components/ui/tabla.css', import.meta.url), 'utf8')
const reglas = Object.fromEntries([['general', css.match(/:root \{([^}]*)\}/)[1]], ...[...css.matchAll(/data-modulo="(\w+)"\]\s*\{([^}]*)\}/g)].map(m => [m[1], m[2]])])
const color = (r, v) => r.match(new RegExp(`${v}: (#\\w{6})`))?.[1]
const luz = (h) => { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
const contraste = (a, b) => { const [x, y] = [luz(a), luz(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05) }

describe('el color de las tablas', () => {
  it('cada página del menú toma el de su módulo, y está definido', () => {
    const rutas = navSections.flatMap(s => s.items).flatMap(i => [i.to, ...(i.analisis ? [i.analisis.to] : []), ...(i.subItems || []).map(x => x.to)])
    for (const r of rutas) expect(reglas[moduloDe(r)], r).toBeTruthy()
    expect(new Set(rutas.map(moduloDe)).size).toBeGreaterThanOrEqual(12)
    for (const [r, m] of [['/admin/analisis-pagos', 'pagos'], ['/admin/analisis-bajas', 'bajas'], ['/admin/retencion', 'clientes'], ['/admin/analisis-costo-pantalla', 'costos'], ['/admin/analisis-inventario', 'inventario'], ['/admin', 'general']]) expect(moduloDe(r)).toBe(m)
  })
  it('se lee: blanco sobre el encabezado y texto oscuro sobre las filas', () => {
    for (const [m, r] of Object.entries(reglas)) {
      for (const v of ['--t-cab', '--t-cab2']) expect(contraste(color(r, v), '#ffffff'), `${m} ${v}`).toBeGreaterThan(5)
      for (const v of ['--t-suave', '--t-hover']) expect(contraste(color(r, v), '#475569'), `${m} ${v}`).toBeGreaterThan(5)
    }
  })
})

describe('totales, barras y orden', () => {
  const f = [{ v: 100 }, { v: '50' }, { v: null }, { v: -200 }]
  it('suma lo que hay y compara con el mayor', () => {
    expect(sumar(f, 'v')).toBe(-50)
    expect(mayorDe(f, 'v')).toBe(200)
    expect(f.map(x => parteDe(x.v, 200))).toEqual([0.5, 0.25, 0, 1])
    expect(parteDe(5, 0)).toBe(0)
  })
  it('se ordena también con Enter y espacio', () => {
    const o = vi.fn(), p = propsOrden(true, 'desc', o), e = { currentTarget: 1, target: 1, preventDefault: vi.fn() }
    expect(p['aria-sort']).toBe('descending')
    p.onKeyDown({ ...e, key: 'Enter' }); p.onKeyDown({ ...e, key: ' ' }); p.onKeyDown({ ...e, key: 'a' }); p.onKeyDown({ ...e, key: 'Enter', target: 2 })
    expect(o).toHaveBeenCalledTimes(2)
    expect(propsOrden(false, 'asc', o)['aria-sort']).toBe('none')
  })
})
