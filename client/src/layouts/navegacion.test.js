import { readFileSync } from 'node:fs'
import { describe, it, expect } from 'vitest'
import { grupoDe, navSections, paginaDe, paginas, unidaDe } from './navegacion'

describe('menú lateral', () => {
  it('tiene cada página del panel una sola vez, y ninguna que no exista', () => {
    const app = readFileSync('src/App.jsx', 'utf8').split('path="/admin"')[1]
    const rutas = [...app.matchAll(/<Route path="([a-z-]+)"/g)].map(m => `/admin/${m[1]}`)
    expect(paginas.map(p => p.to).sort()).toEqual(['/admin', ...rutas].sort())
  })
  it('ubica la página y su grupo, también con barra final', () => {
    expect(paginaDe('/admin/').label).toBe('Dashboard')
    expect(grupoDe('/admin/retencion').label).toBe('Clientes')
    expect(grupoDe('/admin/bajas')).toBeUndefined()
    expect(grupoDe('/admin/plans')).toBeUndefined()
    expect(paginaDe('/admin/clients/12').label).toBe('Ficha del cliente')
    expect(paginaDe('/admin/otra')).toBeUndefined()
  })
  it('Finanzas va debajo del Dashboard', () => expect(navSections.map(s => s.label).slice(0, 3)).toEqual([undefined, 'Finanzas', 'Clientes']))
  it('cinco páginas llevan su análisis adentro, desde cualquiera de las dos rutas', () => {
    const unidas = navSections.flatMap(s => s.items).filter(i => i.analisis)
    expect(unidas.map(i => i.label).sort()).toEqual(['Bajas', 'Costo Pantalla', 'Inventario Equipos', 'Pagos', 'Venta de Equipos'])
    for (const u of unidas) { expect(u.parte).toBeTruthy(); expect([unidaDe(u.to), unidaDe(`${u.analisis.to}/`)]).toEqual([u, u]) }
    expect(unidaDe('/admin/analisis-clientes')).toBeUndefined()
  })
})
