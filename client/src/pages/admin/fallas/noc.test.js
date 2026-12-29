import { describe, expect, it } from 'vitest'
import { COLORES_FALLA, COLOR_OTRAS, centro, coloresDeFallas, delServicio, disponibilidad, eventos, flujo, gravedad, mapaDeCalor, saludCuentas } from './noc'

const HOY = '2026-03-11' // miércoles
let n = 0
const f = (cuentaId, fecha, solucionada = null, extra) => ({ id: ++n, cuentaId, fecha, solucionada, tipo: 'Sin señal', pantallas: 1, clientes: [], origen: 'cuenta', idPantalla: `${cuentaId}-1`, cliente: 'Ana', avisados: 0, ...extra })
const toda = (c, fecha, sol, k = 5) => f(c, fecha, sol, { idPantalla: null, cliente: null, pantallas: k })
const P = [{ cuentaId: 'M1', idPantalla: 'M1-1', pantallas: 5 }, { cuentaId: 'M2', idPantalla: 'M2-1', pantallas: 5 }]

describe('centro de operaciones', () => {
  it('gravedad: cuenta completa, varios de la misma cuenta o demorada, y lo demás', () => {
    const una = f('M1', HOY), vieja = f('M2', '2026-03-09'), otra = f('M1', HOY, null, { idPantalla: 'M1-2' })
    expect(gravedad(toda('M1', HOY), [], HOY)).toBe(1)
    expect(gravedad(una, [una], HOY)).toBe(3)
    expect(gravedad(una, [una, otra], HOY)).toBe(2)
    expect(gravedad(vieja, [vieja], HOY)).toBe(2)
    // El mismo cliente con dos reportes no son dos afectados
    expect(gravedad(una, [una, { ...una, id: 99 }], HOY)).toBe(3)
  })
  it('disponibilidad: el día de la falla cuenta y el del arreglo no; sin sumar dos veces', () => {
    const d = disponibilidad([toda('M1', '2026-03-09', '2026-03-11'), f('M1', '2026-03-09', '2026-03-10')], P, HOY, 4)
    expect(d.dias.map(x => x.sin)).toEqual([0, 5, 5, 0])
    expect([d.dias[1].pct, d.pct]).toEqual([50, 75])
    expect(disponibilidad([f('M1', HOY, HOY)], P, HOY, 1).dias[0].sin).toBe(1)
    // Lo del equipo del cliente no es caída nuestra
    expect(disponibilidad([f('M1', HOY, null, { origen: 'cliente' })], P, HOY, 1).pct).toBe(100)
    expect(disponibilidad([toda('M1', HOY, null, 50)], P, HOY, 1).pct).toBe(0)
    expect(disponibilidad([], [], HOY).pct).toBe(null)
  })
  it('mapa de cuentas: cada estado, y la que no tiene fallas sale normal', () => {
    const fallas = [toda('M1', HOY), f('M2', HOY), ...['2026-01-05', '2026-02-05', '2026-03-05'].map(d => f('M3', d, d)), f('M4', HOY, null, { origen: 'cliente' })]
    expect(saludCuentas({ cuentas: ['M1', 'M2', 'M3', 'M4', 'M5'], fallas, pantallas: P, hoy: HOY }).map(c => c.estado)).toEqual(['caida', 'reportes', 'vigilar', 'reportes', 'normal'])
    expect(delServicio(f('M4', HOY, null, { origen: 'cliente', idPantalla: null }))).toBe(true)
  })
  it('cada tipo de falla abierta tiene su color, también lo del cliente, y no lo arreglado', () => {
    const fallas = [f('M1', HOY), f('M1', HOY, null, { tipo: 'Se congela' }), f('M1', HOY), f('M2', HOY, null, { origen: 'cliente', tipo: 'Se congela' }), f('M2', HOY, HOY, { tipo: 'Sin sonido' })]
    const l = saludCuentas({ cuentas: ['M1', 'M2'], fallas, pantallas: P, hoy: HOY }), tipos = ['Sin señal', 'Se congela', 'Sin sonido']
    expect(l.map(c => [c.abiertas, c.tipos])).toEqual([[3, [{ nombre: 'Sin señal', n: 2 }, { nombre: 'Se congela', n: 1 }]], [1, [{ nombre: 'Se congela', n: 1 }]]])
    expect(coloresDeFallas(l, tipos)).toEqual([{ nombre: 'Sin señal', n: 2, color: COLORES_FALLA[0] }, { nombre: 'Se congela', n: 2, color: COLORES_FALLA[1] }])
    expect(coloresDeFallas([l[1]], tipos)[0].color).toBe(COLORES_FALLA[1]) // el mismo aunque cambien las demás
    const muchos = coloresDeFallas([{ tipos: Array.from({ length: 10 }, (_, i) => ({ nombre: `t${i}`, n: 1 })) }], [])
    expect([new Set(muchos.slice(0, 8).map(t => t.color)).size, muchos[8].color, muchos[9].color]).toEqual([8, COLOR_OTRAS, COLOR_OTRAS])
  })
  it('mapa de calor: semanas de lunes a domingo y sin inventar días que no han llegado', () => {
    const m = mapaDeCalor([f('M1', HOY), f('M2', HOY), f('M1', '2026-03-02')], HOY, 2)
    expect([m.semanas[0][0], m.semanas[1][2], m.semanas[1][3], m.max]).toEqual([{ fecha: '2026-03-02', n: 1 }, { fecha: HOY, n: 2 }, { fecha: '2026-03-12', n: null }, 2])
  })
  it('flujo: entran, se arreglan y quedan pendientes al cerrar la semana', () => {
    expect(flujo([f('M1', '2026-03-03', '2026-03-10'), f('M1', '2026-03-04')], HOY, 2).map(s => [s.entran, s.arregladas, s.pendientes, s.parcial])).toEqual([[2, 0, 2, false], [0, 1, 1, true]])
  })
  it('eventos y estado general', () => {
    const l = [f('M1', '2026-03-01', '2026-03-02'), toda('M2', '2026-03-05')]
    expect(eventos(l).map(e => [e.fecha, e.cierra, e.quien])).toEqual([['2026-03-05', false, 'Cuenta M2'], ['2026-03-02', true, 'Ana'], ['2026-03-01', false, 'Ana']])
    const datos = { cuentas: ['M1', 'M2'], pantallas: P, hoy: HOY }
    expect(centro({ ...datos, fallas: l })).toMatchObject({ estado: 'incidente', caidas: 1, afectadas: 5, sinAvisar: 1, sinFallas: null })
    expect(centro({ ...datos, fallas: [l[0]] })).toMatchObject({ estado: 'normal', sinFallas: 10, abiertas: [] })
    expect(centro({ ...datos, fallas: [] })).toMatchObject({ estado: 'normal', sinFallas: null, reparacion: null, servicio: { pct: 100 } })
  })
})
