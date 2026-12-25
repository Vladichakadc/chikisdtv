import { describe, expect, test } from 'vitest'
import { causaDelMes, deCadaDiez, duracionDeIdos, gruposConfiables, recomendaciones, tarjetas, textoDeDiez, textoMes, titular } from './lecturas'

const data = {
  totalClientes: 257, siguenHoy: 125,
  hitos: [{ mes: 1, pct: 98.4 }, { mes: 3, pct: 98.1 }, { mes: 6, pct: 97.7 }, { mes: 12, pct: 84.6 }],
  momentoCritico: { mes: 7, base: 242, seVan: 25, pct: 10.3 },
  porPlan: [
    { plan: 'Plan Mensual', hitos: { 12: 79.7, 18: 70 } },
    { plan: 'Plan Semestral', hitos: { 12: 80.9, 18: 72 } },
    { plan: 'Plan Anual', hitos: { 12: 100, 18: 85.5 } },
  ],
}

describe('lecturas de retención', () => {
  test('de cada diez y textos de mes', () => {
    expect(deCadaDiez(84.6)).toBe(8)
    expect(deCadaDiez(null)).toBe(null)
    expect(textoDeDiez(98.4)).toBe('casi todos siguen')
    expect(textoDeDiez(84.6)).toBe('8 de cada 10 siguen')
    expect(textoMes(1)).toBe('al mes')
    expect(textoMes(12)).toBe('al año')
    expect(textoMes(6)).toBe('a los 6 meses')
  })
  test('los picos se explican por el fin de cada plan', () => {
    expect(causaDelMes(7)).toMatch(/semestral/)
    expect(causaDelMes(14)).toMatch(/anual/)
    expect(causaDelMes(4)).toBe(null)
  })
  test('titular a un año', () => {
    expect(titular(data)).toEqual({ mes: 12, pct: 84.6, deDiez: 8 })
  })
  test('recomendaciones en orden: momento crítico, plan, base actual', () => {
    const r = recomendaciones(data)
    expect(r.map(x => x.tono)).toEqual(['rojo', 'verde', 'neutro'])
    expect(r[0].titulo).toBe('El mes 7 es el momento en que más clientes se van')
    expect(r[0].texto).toContain('se van 10,3')
    expect(r[1].titulo).toBe('Los clientes de plan anual se quedan más')
    expect(r[1].texto).toContain('A los 18 meses siguen 85,5% de quienes entran con plan anual, frente a 70%')
    expect(r[2].titulo).toBe('Hoy siguen con servicio 125 de 257 clientes activados')
  })
})

describe('tarjetas y grupos con filtros', () => {
  const clientes = [
    { sigue: false, meses: 3 }, { sigue: false, meses: 7 }, { sigue: false, meses: 14 }, { sigue: false, meses: 30 }, { sigue: true, meses: 40 },
  ]
  const base = {
    ...data, totalClientes: 5, siguenHoy: 1, sinFiltrar: 20, clientes,
    hitos: [{ mes: 12, pct: 60, medidos: 5 }],
    antiguedad: [{ tramo: 'Menos de 3 meses', clientes: 0 }, { tramo: 'Más de 2 años', clientes: 1 }],
    ultimos12: { llegan: { valor: 6, antes: 4 }, seVan: { valor: 2, antes: 0 } },
  }
  const de = (d) => Object.fromEntries(tarjetas(d).map(t => [t.clave, t]))
  test('cifras de los clientes filtrados', () => {
    const t = de(base)
    expect(t.activados).toMatchObject({ valor: '5', nota: 'de 20 en total' })
    expect(t.siguen.nota).toBe('20% de los activados')
    expect(t.llegan.cambio).toBe(50)
    expect(t.duracion.valor).toBe('13,5')
  })
  test('sin clientes no inventa cifras', () => {
    const t = de({ ...base, totalClientes: 0, siguenHoy: 0, clientes: [], momentoCritico: null, antiguedad: [], hitos: [{ mes: 12, pct: null, medidos: 0 }] })
    expect([t.siguen.nota, t.anio.valor, t.critico.valor, t.duracion.valor]).toEqual(['— de los activados', '—', '—', '—'])
  })
  test('duración de los que se fueron y grupos con 5 clientes o más', () => {
    expect(duracionDeIdos(clientes).map(t => t.clientes)).toEqual([1, 0, 1, 0, 1, 0, 1])
    expect(gruposConfiables([{ nombre: 'a', clientes: 9, pct: 40 }, { nombre: 'b', clientes: 4, pct: 100 }, { nombre: 'c', clientes: 5, pct: 60 }]).map(g => g.nombre)).toEqual(['c', 'a'])
  })
})
