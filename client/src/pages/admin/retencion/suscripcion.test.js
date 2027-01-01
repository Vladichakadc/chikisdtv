import { expect, test } from 'vitest'
import { lecturaSuscripcion, tarjetasSuscripcion } from './suscripcion'

const base = (mas = {}) => ({
  mrr: { valor: 1500000, cambio: 2.5 }, abandono: { pct: 3.2 }, arpu: 21000, ltv: { valor: 260000, clientes: 40, meses: 11.5 }, perdido: { alMes: 90000, bajas: 5 },
  renovacion: { doce: { vencian: 100, tiempo: 70, tarde: 18, perdidos: 12, renovacion: 88, recuperacion: 60 }, antes: { vencian: 80, renovacion: 90.5, recuperacion: 50 } },
  equipos: { clientes: 30, sinAnotar: 10, equipos: [{ nombre: 'Fire TV', clientes: 20, pct: 66.7 }, { nombre: 'Sin anotar', clientes: 10, pct: 33.3 }] }, ...mas,
})
const de = (d, k) => tarjetasSuscripcion(d).find(t => t.clave === k)

test('los 8 indicadores, con las cuentas que cuadran', () => {
  const l = tarjetasSuscripcion(base())
  expect(l.map(t => t.clave)).toEqual(['mrr', 'abandono', 'renovacion', 'arpu', 'ltv', 'recuperacion', 'perdido', 'equipo'])
  expect(de(base(), 'renovacion')).toMatchObject({ valor: '88%', nota: '88 de 100 planes en 12 meses', cambio: -2.5 })
  expect(de(base(), 'recuperacion')).toMatchObject({ valor: '60%', nota: '18 de 30 que se pasaron de la fecha', cambio: 10 })
  expect(de(base(), 'equipo').nota).toBe('66,7% de 30 clientes')
  expect(de(base({ equipos: { ...base().equipos, sinAnotar: 20 } }), 'equipo').nota).toBe('poco confiable: 20 de 30 clientes sin anotar')
  expect(lecturaSuscripcion(base()).detalle).toContain('dentro de lo sano')
  expect(lecturaSuscripcion(base({ abandono: { pct: 7 } })).detalle).toContain('más de lo sano')
})
test('sin datos lo dice, sin inventar un 0%', () => {
  const nada = { vencian: 0, tiempo: 0, tarde: 0, perdidos: 0, renovacion: null, recuperacion: null }
  const d = base({ abandono: { pct: null }, arpu: 0, ltv: { valor: 0, clientes: 0, meses: 0 }, renovacion: { doce: nada, antes: nada }, equipos: { clientes: 2, equipos: [{ nombre: 'Sin anotar', clientes: 2, pct: 100 }] } })
  for (const k of ['abandono', 'renovacion', 'arpu', 'ltv', 'recuperacion', 'equipo']) expect(de(d, k).valor, k).toBe('—')
  expect(de(d, 'renovacion').cambio).toBeNull()
  expect(lecturaSuscripcion(d).titulo).toBe('Aún no hay vencimientos para medir')
})
