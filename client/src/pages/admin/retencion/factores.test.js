import { describe, expect, test } from 'vitest'
import { lecturaEmbudo, lecturaFactores, nombreTono } from './factores'

const g = (nombre, seFueron, clientes, dif, clara) => ({ nombre, seFueron, clientes, pct: (seFueron / clientes) * 100, dif, clara })
describe('por qué se van', () => {
  test('afirma solo lo que es claro, y nunca dice que sea la causa', () => {
    const d = { clientes: 40, seFueron: 18, factores: [{ titulo: 'Equipo', promedio: 45, grupos: [g('Fire TV', 15, 20, 30, true), g('ONN', 3, 20, -30, true)] }, { titulo: 'País', promedio: 45, grupos: [g('Honduras', 5, 5, 55, false)] }] }
    const l = lecturaFactores(d)
    expect(l.titulo).toBe('Donde más se van: Fire TV')
    expect(l.detalle).toContain('15 de 20 (75%), contra 45%')
    expect(l.detalle).toContain('no prueba')
    expect(lecturaFactores({ ...d, factores: [d.factores[1]] }).titulo).toContain('Ningún grupo')
    expect(lecturaFactores({ clientes: 0 })).toBe(null)
    expect(nombreTono(g('x', 1, 9, 50, false))).toBe('Puede ser casualidad')
  })
  test('embudo: señala el paso con menos renovaciones, sin contar pasos con pocos casos', () => {
    const pasos = [{ renovacion: 1, renovaron: 20, noVolvieron: 10, pct: 66.7 }, { renovacion: 2, renovaron: 18, noVolvieron: 2, pct: 90 }, { renovacion: 3, renovaron: 0, noVolvieron: 1, pct: 0 }]
    expect(lecturaEmbudo({ pasos })).toContain('1.ª renovación: de 30 a quienes ya les tocaba, 10 no volvieron')
    expect(lecturaEmbudo({ pasos: [pasos[2]] })).toContain('muy pocos')
  })
})
