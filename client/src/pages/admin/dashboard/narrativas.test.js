import { describe, it, expect } from 'vitest'
import { narrarComposicion, narrarIngresosCostosAnio, narrarTendenciaMensual, narrarVentasComparativo } from './narrativas'

const limpio = (t) => expect(t).not.toMatch(/NaN|null|undefined|Infinity/)

describe('lecturas de los gráficos del Dashboard', () => {
  it('por año: compara los dos últimos años completos y no el que va en curso', () => {
    const t = narrarIngresosCostosAnio([
      { anio: '2024', completo: true, ganancia: 1000, margenPct: 50 },
      { anio: '2025', completo: true, ganancia: 800, margenPct: 40, crecimientoGananciaPct: -20 },
      { anio: '2026', completo: false, parcial: true, ganancia: 10, margenPct: 90 },
    ])
    expect(t).toContain('20% menos que en 2024')
    expect(t).toContain('El margen bajó 10 puntos')
    expect(t).toContain('**2026** no ha terminado')
    expect(narrarIngresosCostosAnio([{ anio: '2026', parcial: true, comparacion: { etiqueta: 'Ene–Nov', anioAnterior: 2025, ganancia: 500, crecimientoGananciaPct: 25 } }])).toContain('en Ene–Nov van $500, 25% más que en los mismos meses de 2025')
    limpio(t)
    expect(narrarIngresosCostosAnio([{ anio: '2025', completo: true, ganancia: 1, margenPct: 1 }])).toContain('dos años completos')
  })
  it('por mes: usa la medida elegida, admite pérdidas y separa el mes en curso', () => {
    const m = (label, ganancia, x = {}) => ({ label, ganancia, ingresos: 100, costos: 100, ...x })
    const t = narrarTendenciaMensual([m('Ene', -500), m('Feb', 900), m('Mar', 300), m('Abr', 300), m('May', 9999, { parcial: true })])
    expect(t).toContain('**Feb** ($900)')
    expect(t).toContain('**Ene** (-$500)')
    expect(t).toContain('**May** va en $9.999')
    limpio(t)
  })
  it('contra el año anterior: solo los meses que existen en los dos años', () => {
    const t = narrarVentasComparativo([
      { label: 'Sep', ingresos: 500, ingresosAnterior: null, comparable: false },
      { label: 'Oct', ingresos: 150, ingresosAnterior: 100, comparable: true },
      { label: 'Nov', ingresos: 50, ingresosAnterior: 100, comparable: true },
    ], 2025)
    expect(t).toContain('1 de 2 meses')
    expect(t).toContain('$200 frente a $200: **igual**')
    expect(narrarVentasComparativo([], 2025)).toContain('No hay meses con datos')
  })
  it('composición en español', () => {
    expect(narrarComposicion([{ nombre: 'Equipos', valor: 315 }, { nombre: 'Renovaciones', valor: 685 }])).toContain('**Renovaciones** trae el 68,5%')
  })
})
