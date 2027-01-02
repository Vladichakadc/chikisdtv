import { describe, it, expect } from 'vitest'
import { titular, tarjetas, recomendaciones, fmtPesosCorto, fmtCompacto, nombreMes, sumarMesesYm, tonoVar } from './lecturas'

const datos = () => ({
  resumen: {
    ultimoMes: { mes: '2026-10', ingresos: 4200000, ventas: 70, ticket: 60000, vsMesPrevio: 12.5, vsAnioAnterior: -3 },
    enCurso: { mes: '2026-11', dia: 10, diasMes: 30, ventas: 20, ticket: 50000, ingresos: 1000000, proyeccion: 3000000, mismaAlturaMesAnterior: 1500000, vsMismaAltura: -33.3 },
    doceMeses: { desde: '2025-11', hasta: '2026-10', ingresos: 40000000, ventas: 700, ticket: 57143, promedioMensual: 3333333, vsAnterior: 5, ticketVsAnterior: 8, anterior: { ingresos: 38000000, ticket: 52900 } },
    porTipo: { renovacion: { pctIngresos: 70, ventas: 600, ingresos: 28000000 }, activacion: { pctIngresos: 30, ventas: 100, ingresos: 12000000, ticket: 120000 } },
    activaciones: { actuales: 100, anteriores: 130, vsAnterior: -23.1 },
    clientes: { pagaron: 200, vsAnterior: 4, recurrentes: 90, pctRecurrentes: 45 },
  },
  seleccion: {
    ingresos: 40000000, ventas: 700, ticket: 57143, promedioMensual: 3333333, clientes: 200, recurrentes: 90, pctRecurrentes: 45,
    porTipo: { renovacion: { pctIngresos: 70, ventas: 600, ingresos: 28000000 }, activacion: { pctIngresos: 30, ventas: 100, ingresos: 12000000, ticket: 120000 } },
    anterior: { texto: 'los 12 meses anteriores', ingresos: 32000000, ticket: 50000, clientes: 0, porTipo: { activacion: { ventas: 125 } } },
  },
  distribucion: Object.fromEntries(['ultimos12', 'seleccion'].map(k => [k, {
    medios: [{ nombre: 'Nequi', pct: 74, ingresos: 29600000 }, { nombre: 'Nu', pct: 13, ingresos: 5200000 }],
    dias: [{ tramo: '1 al 5', ingresos: 9000000, pct: 22 }, { tramo: '6 al 10', ingresos: 7000000, pct: 17 }],
    usd: { pct: 6.2, ventas: 18, ingresos: 2480000 },
    sinMedio: { ventas: 3, pctVentas: 0.4 },
    clientes: { pctTop10: 16, n80: 119, total: 195, pctN80: 61 },
  }])),
})

describe('lecturas del análisis de pagos', () => {
  it('titular con lo que va del mes, contra el anterior al mismo día', () => {
    const t = titular(datos())
    expect(t.titulo).toBe('En noviembre van $1.000.000')
    expect(t.detalle).toContain('33,3% menos que en octubre a la misma fecha')
    expect(t.detalle).toContain('Octubre cerró en $4.200.000')
    expect(t.tono).toBe('mal')
  })
  it('ocho tarjetas con las cifras del período y su comparación', () => {
    const ts = tarjetas(datos())
    const de = (k) => ts.find(t => t.clave === k)
    expect(ts).toHaveLength(8)
    expect(ts.every(t => t.titulo && t.valor && t.queEs && t.comoSeCalcula)).toBe(true)
    expect(de('medio').alerta).toBe('Alta dependencia')
    expect(de('enCurso').valor).toBe('$3 M')
    expect(de('recaudo').cambio).toBe(25)
    expect(de('recaudo').comoSeCalcula).toContain('En los 12 meses anteriores: **$32.000.000**')
    expect(de('activaciones').cambio).toBe(-20)
    expect(de('clientes').cambio).toBeNull() // sin base para comparar
  })
  it('sin período anterior no hay flechas ni textos vacíos', () => {
    const d = datos()
    d.seleccion.anterior = null
    const ts = tarjetas(d).filter(t => t.clave !== 'enCurso')
    expect(ts.every(t => t.cambio == null)).toBe(true)
    expect(ts.some(t => /undefined|NaN/.test(t.comoSeCalcula + t.valor + t.nota))).toBe(false)
  })
  it('recomendaciones según los datos', () => {
    const rs = recomendaciones(datos())
    expect(rs[0].texto).toContain('por debajo')
    expect(rs.some(r => r.texto.includes('Nequi'))).toBe(true)
    expect(rs.some(r => r.texto.includes('1 al 5'))).toBe(true)
    expect(rs.some(r => r.texto.includes('activaciones bajaron'))).toBe(true)
    expect(rs.length).toBeLessThanOrEqual(5)
  })
  it('los primeros días no proyecta: un pago por 31 no dice nada', () => {
    const d = datos()
    Object.assign(d.resumen.enCurso, { dia: 1, ingresos: 230000, proyeccion: 7130000 })
    const t = tarjetas(d)[0]
    expect([t.titulo, t.valor]).toEqual(['Lo que va de noviembre', '$230 mil'])
    expect(recomendaciones(d).some(r => /proyecci|por debajo/.test(r.texto))).toBe(false)
  })
  it('utilidades', () => {
    expect(fmtPesosCorto(37385733)).toBe('$37,4 M')
    expect(fmtCompacto(2609200)).toBe('2,6M')
    expect(fmtCompacto(431000)).toBe('431k')
    expect(nombreMes('2026-05')).toBe('mayo 2026')
    expect(sumarMesesYm('2026-01', -1)).toBe('2025-12')
    expect(tonoVar(-10)).toBe('mal')
  })
})

describe('tarjetas por línea de negocio', () => {
  const linea = (l, lineas, equipos = []) => {
    const d = datos()
    d.filtros = { linea: l }
    d.seleccion.unidades = 4
    Object.assign(d.distribucion.seleccion, { lineas, equipos })
    return tarjetas(d)
  }
  it('con las dos, el recaudo dice cuánto es de cada una', () => {
    const t = linea('todas', [{ nombre: 'licencias', ingresos: 30000000 }, { nombre: 'equipos', ingresos: 10000000 }])
    expect(t).toHaveLength(8)
    expect(t.find(x => x.clave === 'recaudo').nota).toBe('$30 M licencias · $10 M equipos')
  })
  it('solo equipos: no habla de renovaciones ni de activaciones', () => {
    const t = linea('equipos', [{ nombre: 'equipos', ingresos: 10000000 }], [{ nombre: 'ONN 4K', pct: 60, ingresos: 6000000 }])
    expect(t).toHaveLength(8)
    expect(t.some(x => ['renovacion', 'activaciones'].includes(x.clave))).toBe(false)
    expect(t.find(x => x.clave === 'unidades').valor).toBe('4')
    expect(t.find(x => x.clave === 'equipo').valor).toBe('ONN 4K')
  })
})
