import { describe, expect, test } from 'vitest'
import { lecturaArbol, siguienteDimension, textoRango } from './arbol'

const rangos = { ahora: { desde: '2026-12', hasta: '2026-12', corte: 15 }, antes: { desde: '2026-11', hasta: '2026-11', corte: 15 } }
const nivel = (antes, ahora, pa, ph, valor = 'Todo el ingreso') => ({ valor, antes, ahora, cambio: ahora - antes, pagosAntes: pa, pagosAhora: ph })
describe('árbol del ingreso', () => {
  test('dice cuánto cambió, contra qué y qué pesó más', () => {
    const l = lecturaArbol({ rangos, niveles: [nivel(100000, 60000, 5, 3)], causa: { porPagos: -40000, porValor: 0 } })
    expect(l.titulo).toBe('El ingreso bajó $40.000, 40%')
    expect(l.detalle).toContain('hasta el día 15')
    expect(l.detalle).toContain('cantidad de pagos: de 5 a 3')
    expect(lecturaArbol({ rangos, niveles: [nivel(0, 50000, 0, 1)], causa: null }).titulo).toBe('El ingreso subió $50.000')
    expect(lecturaArbol({ rangos, niveles: [nivel(0, 0, 0, 0)], causa: null }).detalle).toBe(null)
    expect(lecturaArbol({ rangos, niveles: [nivel(1, 1, 1, 1), nivel(9, 9, 1, 1, 'Anual')], causa: null }).titulo).toBe('En Anual, el ingreso quedó igual')
  })
  test('rangos de varios meses', () => {
    expect(textoRango({ desde: '2026-02', hasta: '2027-01', corte: 31 })).toBe('feb 2026 a ene 2027')
  })
  test('al abrir un grupo sigue el dato que más separa', () => {
    const d = [{ clave: 'pais', grupos: [{ cambio: -5 }] }, { clave: 'pago', grupos: [{ cambio: -4 }, { cambio: 1 }] }, { clave: 'medio', grupos: [{ cambio: 9 }, { cambio: 2 }] }, { clave: 'persona', grupos: [{ cambio: 50 }, { cambio: 2 }] }]
    expect(siguienteDimension(d, 'plan')).toBe('medio')
    expect(siguienteDimension(d, 'pais')).toBe('pais')
    expect(siguienteDimension([d[3]], 'plan')).toBe('persona')
    expect(siguienteDimension([], 'plan')).toBe(null)
  })
})
