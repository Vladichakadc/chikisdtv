import { test, expect } from 'vitest'
import { avance, cambiaHistoria, estaVigente, lecturaCaja, lecturaMeta, titular } from './lecturas'

const actual = { ingresos: 600000, costos: 100000, gastos: 200000, ganancia: 500000, real: 300000, diasRestantes: 10, porRenovar: 100000, cierreEsperado: 700000 }
const base = { mes: '2026-03', gastos: [{}], actual, meta: { ingresos: 1000000 } }

test('titular: sin gastos, en positivo y en negativo', () => {
  expect(titular({ ...base, gastos: [] }).titulo).toContain('Registra tus gastos')
  expect(titular(base).titulo).toBe('En marzo te van quedando $300.000')
  expect(titular({ ...base, actual: { ...actual, real: -50000 } }).titulo).toContain('faltan $50.000')
})

test('avance de la meta: falta y ritmo por día', () => {
  expect(avance(600000, 1000000, 10)).toEqual({ pct: 60, falta: 400000, porDia: 40000, cumplida: false })
  expect(avance(1, null, 10)).toBeNull()
  // 99,9% no se redondea a 100 si todavía falta
  expect(avance(999, 1000, 1).pct).toBe(99)
  expect(lecturaMeta(base)).toContain('quedarían $300.000 por vender')
  expect(lecturaMeta({ ...base, actual: { ...actual, ingresos: 1200000 } })).toBe('Meta cumplida: vas 20% por encima.')
  expect(lecturaMeta({ ...base, meta: null })).toBeNull()
})

test('caja: sin saldo no afirma si alcanza; con saldo avisa la primera semana en rojo', () => {
  const c = { totales: { entra: 100, sale: 300, queda: -200 }, saldo: null, primeraEnRojo: '2026-03-10', peorSemana: { desde: '2026-04-07', saldo: -250 } }
  expect(lecturaCaja(c)).toContain('Saldrían $200 más')
  expect(lecturaCaja({ ...c, saldo: { monto: 0 } })).toContain('faltarían $250')
  expect(lecturaCaja({ ...c, saldo: { monto: 0 }, primeraEnRojo: null, peorSemana: { desde: '2026-04-07', saldo: 80 } })).toContain('El dinero alcanza')
})

test('vigencia y cambios que parten el gasto', () => {
  const g = { monto: 100, cadaMeses: 1, desde: '2026-01', hasta: null }
  expect(estaVigente(g, '2026-03')).toBe(true)
  expect(estaVigente({ ...g, hasta: '2026-02' }, '2026-03')).toBe(false)
  expect(estaVigente({ ...g, cadaMeses: 0 }, '2026-03')).toBe(false)
  expect(cambiaHistoria(g, { ...g, monto: '120' }, '2026-03')).toBe(true)
  expect(cambiaHistoria(g, { ...g, monto: '100' }, '2026-03')).toBe(false)
  expect(cambiaHistoria({ ...g, desde: '2026-03' }, { ...g, monto: '120' }, '2026-03')).toBe(false)
})
