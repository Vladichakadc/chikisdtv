import { expect, test } from 'vitest'
import { atencion, ritmoMeta } from './resumen'

const hoy = new Date(2026, 11, 27)
const plan = (ingresos, caja) => ({ actual: { ingresos, diasRestantes: 5 }, meta: { ingresos: 900000 }, caja })

test('sin datos o con todo al día no pide atención', () => {
  expect(atencion()).toEqual([])
  expect(atencion({ operacion: { vencidas: { clientes: 0 }, porVencer: { clientes: 0 }, capacidad: { total: 40, libres: 10 } }, stats: { clientesConDeuda: 0 }, plan: plan(900000) }, hoy)).toEqual([])
})

test('ordena primero las alertas y lleva a dónde resolverlas', () => {
  const l = atencion({
    operacion: { diasAlerta: 8, vencidas: { clientes: 7, pantallas: 9, venceHoy: 1 }, porVencer: { clientes: 1, pantallas: 2 }, capacidad: { total: 40, libres: 1 } },
    stats: { clientesConDeuda: 3, montoDeudaTotal: 135000, montoDeudaUSD: 12.5 },
    plan: plan(380000, { saldo: { monto: 1 }, primeraEnRojo: '2027-01-10' }),
    pulso: { tarjetas: [{ id: 'churn', valor: 25, tono: 'alerta', detalle: 'x' }] },
  }, hoy)
  expect(l.map(x => x.id)).toEqual(['vencidos', 'caja', 'abandono', 'meta', 'deuda', 'porVencer', 'cupos'])
  expect(l[0].detalle).toBe('9 pantallas · 1 vence hoy')
  expect(l[4].titulo).toMatch(/135\.000 \+ US\$12\.5 por cobrar/)
  expect(l[5].titulo).toBe('1 cliente vence en 8 días')
  expect(l.every(x => x.vista || x.ruta || x.categoria)).toBe(true)
})

test('sin saldo de caja registrado no se afirma que falte dinero', () => {
  expect(atencion({ plan: plan(900000, { saldo: null, primeraEnRojo: '2027-01-10' }) }, hoy)).toEqual([])
})

test('la meta se compara con los días que han pasado', () => {
  expect(ritmoMeta(plan(380000), hoy)).toMatchObject({ pct: 42, esperado: 87, atrasada: true })
  expect(ritmoMeta(plan(800000), hoy).atrasada).toBe(false)
  expect(ritmoMeta({ ...plan(1), meta: null }, hoy)).toBe(null)
})

test('las fallas abiertas son urgentes y dicen desde cuándo', () => {
  const una = atencion({ fallas: { abiertas: [{}], afectadas: 1, masAntigua: 0 } }, hoy)
  expect(una).toMatchObject([{ id: 'fallas', tono: 'alerta', titulo: '1 falla sin arreglar', detalle: '1 pantalla afectada · desde hoy', vista: 'fallas' }])
  expect(atencion({ fallas: { abiertas: [{}, {}], afectadas: 5, masAntigua: 4 } }, hoy)[0].detalle).toBe('5 pantallas afectadas · la más antigua, hace 4 días')
  expect(atencion({ fallas: { abiertas: [], afectadas: 0, masAntigua: null } }, hoy)).toEqual([])
})
