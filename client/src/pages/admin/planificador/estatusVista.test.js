// Pruebas de la lógica del panel Estatus Cliente (filtros, contadores, orden y
// barra de vigencia). Correr con: cd client && npm test
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import {
  calcularEstatus, progresoPlan, siguienteOrden, VISTA_INICIAL, ORDENES_MOVIL, claveOrden, ordenDesdeValor,
} from './estatusVista'

// Hoy fijo: 17-12-2026 (mediodía local, para no depender de la zona horaria)
beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date(2026, 11, 17, 12, 0, 0)) })
afterEach(() => { vi.useRealTimers() })

const PANTALLAS = [
  { idPantalla: 'M001-1', cuentaId: 'M001', nombre: 'Ana', apellido: 'Rojas', nickname: 'Ana R', customerId: '10',
    inicioReal: '2026-11-15', duracionReal: '2026-12-15', debe: true, montoDebe: 15000 },
  { idPantalla: 'M001-2', cuentaId: 'M001', nombre: 'Luis', apellido: 'Pérez', nickname: 'Lucho', customerId: '11',
    inicioReal: '2026-12-01', duracionReal: '2026-12-21' },
  { idPantalla: 'M002-1', cuentaId: 'M002', nombre: 'Carla', apellido: 'Gómez', nickname: 'Carla G', customerId: '12',
    inicioReal: '2026-07-01', duracionReal: '2027-06-30', tipoPlan: 'Plan Anual', debe: true, montoDebeUSD: 5 },
  { idPantalla: 'M002-2', cuentaId: 'M002', nombre: '', apellido: '', nickname: '' },
  { idPantalla: 'M003-1', cuentaId: 'M003', nombre: 'Beto', apellido: 'Díaz', nickname: 'Beto', cortesia: true,
    inicioReal: '2026-12-01', duracionReal: '2027-03-01', debe: true, montoDebe: 30000 },
]

const vista = (extra = {}) => ({ ...VISTA_INICIAL, ...extra })

describe('calcularEstatus', () => {
  it('suma varios estados a la vez', () => {
    const { filas, conteos } = calcularEstatus(PANTALLAS, vista({ estado: ['alerta', 'vencido'] }), 8)
    expect(conteos.alerta && conteos.vencido).toBeTruthy()
    expect(filas).toHaveLength(conteos.alerta + conteos.vencido)
  })
  it('clasifica cada pantalla y cuenta los estados', () => {
    const { conteos } = calcularEstatus(PANTALLAS, vista(), 8)
    expect(conteos).toEqual({ ALL: 5, vencido: 1, alerta: 1, vigente: 1, cortesia: 1, libre: 1, deben: 3 })
  })

  it('ordena por urgencia por defecto: vencidos primero y sin fecha al final', () => {
    const { filas } = calcularEstatus(PANTALLAS, vista(), 8)
    expect(filas.map(f => f.idPantalla)).toEqual(['M001-1', 'M001-2', 'M003-1', 'M002-1', 'M002-2'])
    expect(filas[0]._dias).toBe(-2)
  })

  it('filtra por estado sin cambiar los contadores', () => {
    const { filas, conteos } = calcularEstatus(PANTALLAS, vista({ estado: ['alerta'] }), 8)
    expect(filas.map(f => f.idPantalla)).toEqual(['M001-2'])
    expect(conteos.ALL).toBe(5)
  })

  it('la búsqueda acota filas y contadores, sin importar mayúsculas', () => {
    const r = calcularEstatus(PANTALLAS, vista({ busqueda: 'ana ROJAS' }), 8)
    expect(r.filas.map(f => f.idPantalla)).toEqual(['M001-1'])
    expect(r.conteos.ALL).toBe(1)
    expect(calcularEstatus(PANTALLAS, vista({ busqueda: 'rojas ana' }), 8).filas).toHaveLength(1)
    const nada = calcularEstatus(PANTALLAS, vista({ busqueda: 'zzz' }), 8)
    expect(nada.filas).toHaveLength(0)
    expect(nada.conteos.ALL).toBe(0)
    expect(calcularEstatus(PANTALLAS, vista({ busqueda: 'm002' }), 8).filas).toHaveLength(2)
  })

  it('"Con deuda" muestra solo quien debe y suma la cartera visible por moneda', () => {
    const { filas, totales } = calcularEstatus(PANTALLAS, vista({ soloDeben: true }), 8)
    expect(filas.map(f => f.idPantalla).sort()).toEqual(['M001-1', 'M002-1', 'M003-1'])
    expect(totales).toEqual({ cop: 45000, usd: 5 })
  })

  it('ordena por deuda en pesos y después en dólares', () => {
    const asc = calcularEstatus(PANTALLAS, vista({ orden: { key: 'deuda', dir: 'asc' } }), 8).filas
    expect(asc.map(f => f.idPantalla)).toEqual(['M002-1', 'M001-1', 'M003-1', 'M001-2', 'M002-2'])
    const desc = calcularEstatus(PANTALLAS, vista({ orden: { key: 'deuda', dir: 'desc' } }), 8).filas
    expect(desc.slice(0, 3).map(f => f.idPantalla)).toEqual(['M003-1', 'M001-1', 'M002-1'])
  })

  it('ordena por cliente alfabéticamente', () => {
    const { filas } = calcularEstatus(PANTALLAS, vista({ orden: { key: 'cliente', dir: 'asc' } }), 8)
    expect(filas.map(f => f.nombre || '-')).toEqual(['Ana', 'Beto', 'Carla', 'Luis', '-'])
  })
})

describe('progresoPlan', () => {
  it('da el porcentaje del plan consumido', () => {
    expect(progresoPlan({ inicioReal: '2026-12-01', duracionReal: '2026-12-21' })).toBe(80)
    expect(progresoPlan({ inicioReal: '2026-11-15', duracionReal: '2026-12-15' })).toBe(100)
    expect(progresoPlan({ inicioReal: '2027-01-01', duracionReal: '2027-02-01' })).toBe(0)
    expect(progresoPlan({ duracionReal: '2027-02-01' })).toBeNull()
  })
})

describe('siguienteOrden', () => {
  it('alterna ascendente, descendente y vuelve al orden por urgencia', () => {
    const a = siguienteOrden(VISTA_INICIAL.orden, 'cliente')
    expect(a).toEqual({ key: 'cliente', dir: 'asc' })
    const b = siguienteOrden(a, 'cliente')
    expect(b).toEqual({ key: 'cliente', dir: 'desc' })
    expect(siguienteOrden(b, 'cliente')).toEqual(VISTA_INICIAL.orden)
  })
})

describe('orden en el celular', () => {
  it('cada opción va y vuelve entre el valor del selector y el orden', () => {
    for (const { value } of ORDENES_MOVIL) expect(claveOrden(ordenDesdeValor(value))).toBe(value)
    expect(claveOrden(VISTA_INICIAL.orden)).toBe('dias:asc')
  })

  it('un valor desconocido vuelve al orden por urgencia', () => {
    expect(ordenDesdeValor('')).toEqual(VISTA_INICIAL.orden)
    expect(ordenDesdeValor('cliente:lado')).toEqual(VISTA_INICIAL.orden)
  })

  it('"Mayor deuda" pone primero a quien más debe', () => {
    const { filas } = calcularEstatus(PANTALLAS, { ...VISTA_INICIAL, orden: ordenDesdeValor('deuda:desc') })
    const deudas = filas.map(f => f.montoDebe || 0)
    expect(deudas[0]).toBe(Math.max(...deudas))
  })
})
