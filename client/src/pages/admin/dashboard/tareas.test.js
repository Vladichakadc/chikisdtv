import { test, expect } from 'vitest'
import { textoMotivo, montoDeuda, mensajeCobro, contactosDe, filtrarTareas } from './tareas'

const sin = (s) => s.replace(/\u00a0/g, ' ')

test('textoMotivo: días y deuda en lenguaje claro', () => {
  expect(textoMotivo({ tipo: 'recordar', dias: 0 })).toBe('Vence hoy')
  expect(textoMotivo({ tipo: 'recordar', dias: 1 })).toBe('Vence mañana')
  expect(textoMotivo({ tipo: 'recordar', dias: 5 })).toBe('Vence en 5 días')
  expect(textoMotivo({ tipo: 'llamar', dias: -1 })).toBe('Venció hace 1 día')
  expect(textoMotivo({ tipo: 'llamar', dias: -40 })).toMatch(/decide si lo das de baja/)
  expect(textoMotivo({ tipo: 'cobrar', dias: null, montoDebe: 20000 })).toMatch(/20\.000.*sin fecha registrada/)
  expect(textoMotivo({ tipo: 'cobrar', dias: 12, montoDebe: null })).toMatch(/sin monto registrado.*hace 12 días/)
})

test('montoDeuda: pesos y dólares nunca se suman', () => {
  expect(sin(montoDeuda(20000, 12.5))).toMatch(/20\.000 \+ US\$12\.5$/)
  expect(montoDeuda(0, null)).toBe('')
})

test('mensajeCobro: total por moneda y fecha solo si es una sola', () => {
  const m = (x) => ({ tipo: 'cobrar', nombre: 'Ana', ...x })
  const uno = mensajeCobro({ motivos: [m({ montoDebe: 20000, debeDesde: '2026-11-05' })] })
  expect(uno).toMatch(/Hola, Ana/)
  expect(uno).toMatch(/20\.000/)
  expect(uno).toMatch(/5 de noviembre de 2026/)
  const dos = mensajeCobro({ motivos: [m({ montoDebe: 20000, debeDesde: '2026-11-05' }), m({ montoDebe: 5000, debeDesde: null }), { tipo: 'llamar', dias: -2 }] })
  expect(dos).toMatch(/25\.000/)
  expect(dos).not.toMatch(/desde el/)
})

test('contactosDe y filtrarTareas', () => {
  const motivos = [{ tipo: 'llamar', idPantalla: 'A', etapa: 'dia' }, { tipo: 'cobrar', idPantalla: 'A' }]
  expect(contactosDe(motivos, 'manual')).toEqual([
    { idPantalla: 'A', tipo: 'renovacion', canal: 'manual', etapa: 'dia' },
    { idPantalla: 'A', tipo: 'cobro', canal: 'manual' },
  ])
  expect(filtrarTareas([{ motivos }], ['cobrar']).length).toBe(1)
  expect(filtrarTareas([{ motivos }], ['recordar']).length).toBe(0)
  expect(filtrarTareas([{ motivos }], ['recordar', 'cobrar']).length).toBe(1)
  expect(filtrarTareas([{ motivos }], []).length).toBe(1)
})
