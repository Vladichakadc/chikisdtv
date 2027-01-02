import { describe, expect, it } from 'vitest'
import { agruparPlanes, alternar, cantidadesDe, grupoDe, mensajeOferta, opcionesOferta, porPantallas } from './ofertaRapida'

let id = 0
const plan = (nombre, numeroPantallas, precio, duracionDias = 30, activo = true) => ({ id: ++id, nombre, numeroPantallas, precio, duracionDias, activo })
const catalogo = [
  plan('Plan Anual', 1, 140000, 365), plan('Plan Anual', 2, 240000, 365), plan('Plan Mensual', 1, 15000), plan('Plan Mensual 2 Pantallas', 2, 28000),
  plan('Plan Semestral', 1, 80000, 180), plan('3 Pantallas', 3, 40000), plan('1 Pantalla', 1, 8000), plan('Viejo', 1, 1, 30, false),
]
const grupos = agruparPlanes(catalogo)

describe('catálogo', () => {
  it('une el mismo plan con distintas pantallas y deja aparte lo repetido', () => {
    expect(grupos.map(g => [g.nombre, Object.keys(g.porPantallas).join()])).toEqual([['1 Pantalla', '1'], ['Mensual', '1,2,3'], ['Semestral', '1'], ['Anual', '1,2']])
    expect(cantidadesDe(grupos)).toEqual([1, 2, 3])
    expect(grupoDe(grupos, catalogo[3]).nombre).toBe('Mensual')
  })
  it('no pierde ningún plan activo aunque esté repetido', () => {
    const g = agruparPlanes([plan('Plan Anual', 1, 10), plan('Plan Anual', 1, 20), plan('Plan Anual', 1, 30)])
    expect(g.flatMap(x => Object.values(x.porPantallas))).toHaveLength(3)
  })
})

describe('opciones', () => {
  it('una por cada cruce; lo que no tiene precio se puede escribir', () => {
    const o = opcionesOferta(grupos, ['mensual', 'semestral'], [2, 1])
    expect(o.map(x => [x.pantallas, x.nombre, x.precio])).toEqual([[1, 'Mensual', 15000], [1, 'Semestral', 80000], [2, 'Mensual', 28000], [2, 'Semestral', null]])
    expect(opcionesOferta(grupos, ['semestral'], [2], { 'semestral|2': '150000' })[0]).toMatchObject({ precio: 150000, negociado: true, dur: { totalMeses: 7 } })
  })
  it('un precio vacío o en cero vuelve al catálogo, y un plan de “1 Pantalla” no se ofrece con 2', () => {
    for (const v of ['', '0']) expect(opcionesOferta(grupos, ['anual'], [1], { 'anual|1': v })[0]).toMatchObject({ precio: 140000, negociado: false })
    expect(opcionesOferta(grupos, ['1 pantalla'], [2])).toEqual([])
  })
  it('siempre queda una marcada', () => {
    expect(alternar([1], 1)).toEqual([1])
    expect(alternar([1, 2], 1)).toEqual([2])
  })
})

describe('mensaje', () => {
  const texto = (claves, pantallas, extra) => mensajeOferta(opcionesOferta(grupos, claves, pantallas).filter(o => o.precio > 0), { moneda: 'COP', trm: 4000, ...extra })
  it('con una opción no numera ni pide elegir', () => {
    const t = texto(['anual'], [1])
    expect(t).toMatch(/\*Plan Anual: \$\s?140\.000\*\n1 pantalla · 12 meses \+ 2 de regalo · sale a \$\s?10\.000\/mes/)
    expect(t).not.toMatch(/1️⃣|número de la opción/)
  })
  it('con varias numera seguido, por pantallas, igual que la tarjeta', () => {
    const t = texto(['mensual', 'anual'], [1, 2])
    expect(t.match(/📺 \*[^*]+\*/g)).toEqual(['📺 *1 pantalla*', '📺 *2 pantallas*'])
    expect(t).toMatch(/4️⃣ \*Anual\* — \*\$\s?240\.000\*/)
    expect(t).toContain('número de la opción')
    const o = opcionesOferta(grupos, ['mensual', 'anual'], [1, 2])
    expect(porPantallas(o).flatMap(([, l]) => l.map(x => x.numero))).toEqual([1, 2, 3, 4])
  })
  it('en dólares convierte y pone PayPal primero', () => {
    const t = texto(['mensual'], [2], { moneda: 'USD' })
    expect(t).toContain('USD ')
    expect(t.indexOf('PayPal')).toBeLessThan(t.indexOf('Nequi'))
  })
})
