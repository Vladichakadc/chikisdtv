import { describe, expect, test } from 'vitest'
import { porPlan, recomendaciones, repartoDelIngreso, tarjetas, textoPeriodo, titular, mesesDelReparto } from './lecturas'
import { fmtPesos, fmtPesosCorto } from '../pagos/lecturas'

const tot = (x) => ({ ingLicencias: 0, ingEquipos: 0, recargas: 0, impuesto: 0, costoEquipos: 0, ingresos: 0, costos: 0, ganancia: 0, margen: null, ...x })
const base = {
  totales: tot({ ingLicencias: 800, ingEquipos: 200, recargas: 290, impuesto: 10, costoEquipos: 100, ingresos: 1000, costos: 400, ganancia: 600, margen: 60 }),
  comparacion: null, serie: [], promedioMensual: 300, mesesCerrados: 2,
  mejorMes: { mes: '2026-01', ganancia: 400 }, peorMes: { mes: '2026-02', ganancia: -50 },
  retorno: { porPeso: 1.5, tir: null, recuperacion: null, siempreEnVerde: true },
  concentracion: { clientes: 0, porCliente: 0, curva: [] }, equiposSinCosto: { total: 0, sinCosto: 0 },
}
const carta = (d, clave) => tarjetas(d).find(t => t.clave === clave)

describe('lecturas del análisis financiero', () => {
  test('período en palabras', () => {
    expect(textoPeriodo({})).toBe('todo el historial')
    expect(textoPeriodo({ anios: ['2026', '2025'] })).toBe('2025, 2026')
    expect(textoPeriodo({ anios: ['2026'], meses: ['10', '2'] })).toBe('febrero, octubre de 2026')
    expect(textoPeriodo({ meses: ['1'] })).toBe('enero de todos los años')
  })

  test('titular con ganancia, con pérdida y sin datos', () => {
    expect(titular(base).titulo).toBe('De cada $100 que entran, quedan $60')
    expect(titular({ totales: tot({ ingresos: 100, costos: 300, ganancia: -200, margen: -200 }) }).titulo).toBe('Se perdieron $200')
    expect(titular({ totales: tot({ costos: 300, ganancia: -300 }) }).titulo).toMatch(/ningún ingreso/)
    expect(titular({ totales: tot() }).detalle).toBeNull()
  })

  test('las tarjetas comparan solo cuando hay un año anterior', () => {
    expect(carta(base, 'ingresos').cambio).toBeUndefined()
    const c = { ...base, comparacion: { anio: '2025', meses: 2, actual: tot({ ingresos: 1000, costos: 440, ganancia: 560, margen: 56 }), antes: tot({ ingresos: 800, costos: 400, ganancia: 400, margen: 50 }) } }
    expect(carta(c, 'ingresos').cambio).toBe(25)
    expect(carta(c, 'costos').cambio).toBeUndefined()
    expect(carta(c, 'costos').nota).toBe('10% más que en 2025')
    expect(recomendaciones(c)[0].texto).toContain('6 puntos')
  })

  test('las tortas suman el total y omiten lo que no aplica', () => {
    expect(repartoDelIngreso(base.totales).reduce((s, p) => s + p.valor, 0)).toBe(1000)
    expect(repartoDelIngreso(tot({ ingresos: 10, costos: 20, ganancia: -10 }))).toEqual([])
    expect(porPlan([{ nombre: 'Anual', ingresos: 5 }, { nombre: '3+1', ingresos: 2 }, { nombre: 'Sin plan', ingresos: 1 }], 'ingresos').map(p => [p.nombre, p.valor]))
      .toEqual([['Anual', 5], ['Otros planes', 3]])
  })

  test('los negativos llevan el signo antes del peso', () => {
    expect(fmtPesos(-51953)).toBe('-$51.953')
    expect(fmtPesosCorto(-1700000)).toBe('-$1,7 M')
    expect(fmtPesosCorto(-52000)).toBe('-$52 mil')
  })

  test('avisa de equipos sin costo y de meses con pérdida', () => {
    const r = recomendaciones({ ...base, serie: [{ mes: '2026-02', ganancia: -50, parcial: false }], equiposSinCosto: { total: 10, sinCosto: 4 } })
    expect(r.map(x => x.texto).join()).toMatch(/1 mes con pérdida.*4 de 10/)
    expect(recomendaciones(base)[0].texto).toMatch(/Sin alertas/)
  })

  test('el reparto muestra 12 meses atrás y los que vienen; con año, solo ese año', () => {
    const serie = Array.from({ length: 30 }, (_, i) => ({ mes: String(i), parcial: i === 19, futuro: i > 19 }))
    const sin = { anios: [] }
    expect(mesesDelReparto(serie, sin, false).map(m => m.mes)).toEqual(serie.slice(7).map(m => m.mes))
    expect(mesesDelReparto(serie, sin, true).map(m => m.mes)).toEqual(serie.slice(14, 26).map(m => m.mes))
    expect(mesesDelReparto(serie, { anios: ['2026'] }, false)).toHaveLength(30)
  })
})
