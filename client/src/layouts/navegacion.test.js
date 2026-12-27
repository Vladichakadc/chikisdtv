import { readFileSync } from 'node:fs'
import { describe, it, expect } from 'vitest'
import { grupoDe, paginaDe, paginas } from './navegacion'

describe('menú lateral', () => {
  it('tiene cada página del panel una sola vez, y ninguna que no exista', () => {
    const app = readFileSync('src/App.jsx', 'utf8').split('path="/admin"')[1]
    const rutas = [...app.matchAll(/<Route path="([a-z-]+)" element=\{<(?!Navigate)/g)].map(m => `/admin/${m[1]}`)
    expect(paginas.map(p => p.to).sort()).toEqual(['/admin', ...rutas].sort())
  })
  it('ubica la página y su grupo, también con barra final', () => {
    expect(paginaDe('/admin/').label).toBe('Dashboard')
    expect(grupoDe('/admin/retencion').label).toBe('Clientes')
    expect(grupoDe('/admin/bajas').label).toBe('Bajas')
    expect(grupoDe('/admin/plans')).toBeUndefined()
    expect(paginaDe('/admin/clients/12').label).toBe('Ficha del cliente')
    expect(paginaDe('/admin/otra')).toBeUndefined()
  })
})
