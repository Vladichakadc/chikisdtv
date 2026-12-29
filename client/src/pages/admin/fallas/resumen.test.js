import { describe, it, expect } from 'vitest'
import { bajasTrasFalla, contiene, filtrarFallas, pantallasAfectadas, paraDashboard, reportesPorMes, porCliente, porCuenta } from './resumen'

const HOY = '2026-03-10'
let n = 0
const f = (cuentaId, fecha, solucionada = null, tipo = 'Sin señal', extra) => ({ id: ++n, cuentaId, fecha, solucionada, tipo, pantallas: 1, clientes: [], origen: 'cuenta', ...extra })
const VACIOS = { buscar: '', estados: [], cuentas: [], tipos: [], causas: [], periodo: 0 }

describe('fallas y soporte', () => {
  it('por cuenta: ventana de 90 días, abiertas, días en resolver y orden', () => {
    const r = porCuenta([
      f('M2', '2026-03-01', '2026-03-03'), f('M2', '2026-02-01', '2026-02-02', 'Se congela'), f('M2', '2026-03-09', null, 'Se congela'),
      f('M10', '2025-01-01', '2025-01-01'), f('M1', '2026-03-10'),
    ], [{ cuentaId: 'M2', pantallas: 3 }], HOY)
    expect(r.map(x => [x.cuentaId, x.recientes, x.total, x.abiertas, x.diasEnResolver, x.problematica]))
      .toEqual([['M2', 3, 3, 1, 1.5, true], ['M1', 1, 1, 1, null, false], ['M10', 0, 1, 0, 0, false]])
    expect([r[0].pantallas, r[0].tipoFrecuente, r[0].ultima]).toEqual([3, 'Se congela', '2026-03-09'])
  })
  it('tres clientes el mismo día son una falla; el internet del cliente no cuenta contra la cuenta', () => {
    const l = ['1', '2', '3'].map(c => f('M1', HOY, null, 'Sin señal', { customerId: c, cliente: c }))
    l.push(f('M1', '2026-03-01', HOY, 'Sin señal', { customerId: '1', cliente: '1', causa: 'Internet del cliente', origen: 'cliente' }))
    const [c] = porCuenta(l, [], HOY)
    expect([c.recientes, c.abiertas, c.problematica]).toEqual([1, 3, false])
    expect(porCliente(l)[0]).toMatchObject({ customerId: '1', reportes: 2 })
  })
  it('un error nuestro no cuenta contra la cuenta padre, pero sí se relaciona con una baja', () => {
    const l = [f('M1', '2026-03-01', HOY, 'Clave o acceso', { origen: 'nuestra', clientes: ['1'] })]
    expect(porCuenta(l, [], HOY)).toEqual([])
    expect(bajasTrasFalla([{ idBaja: 'B1', customerId: '1', fechaBaja: '2026-03-05' }], l, 0, HOY).tras).toHaveLength(1)
  })
  it('si un cliente tumbó la cuenta completa, no se culpa a la cuenta pero sí se cruza con las bajas', () => {
    const l = [f('M1', '2026-03-01', HOY, 'Clave o acceso', { origen: 'cliente', clientes: ['1', '2'] })]
    expect(porCuenta(l, [], HOY)).toEqual([])
    expect(bajasTrasFalla([{ idBaja: 'B2', customerId: '2', fechaBaja: '2026-03-05' }], l, 0, HOY).tras).toHaveLength(1)
  })
  it('pantallas sin servicio: no suma dos veces al cliente de una cuenta caída', () => {
    const l = [f('M1', HOY, null, 'Otra', { pantallas: 5 }), f('M1', HOY, null, 'Otra', { idPantalla: 'M1-1' }), f('M2', HOY, null, 'Otra', { idPantalla: 'M2-1', pantallas: 2 }), f('M3', HOY, HOY, 'Otra', { pantallas: 9 })]
    expect(pantallasAfectadas(l)).toBe(7)
  })
  it('filtros: periodo conserva lo abierto y la búsqueda ignora tildes', () => {
    const l = [f('M1', '2025-01-01'), f('M2', '2025-01-01', '2025-01-02'), f('M3', HOY, HOY, 'Otra', { cliente: 'Julián Ortiz' })]
    expect(filtrarFallas(l, { ...VACIOS, periodo: 90 }, HOY).map(x => x.cuentaId)).toEqual(['M1', 'M3'])
    expect(filtrarFallas(l, { ...VACIOS, buscar: 'ortiz julian' }, HOY).map(x => x.cuentaId)).toEqual(['M3'])
    expect(filtrarFallas(l, { ...VACIOS, causas: ['Sin definir'], estados: ['Arreglada'] }, HOY)).toHaveLength(2)
    expect(contiene('Peña', 'pena')).toBe(true)
  })
  it('bajas: solo si la falla afectó a ese cliente y fue hasta 30 días antes', () => {
    const l = [f('M1', '2026-02-01', null, 'Sin señal', { clientes: ['1', '2'] }), f('M2', '2026-02-01', null, 'Otra', { clientes: ['3'], idPantalla: 'M2-1', causa: 'Equipo del cliente', origen: 'cliente' })]
    const b = (customerId, fechaBaja, clave = 'otro') => ({ idBaja: `B${customerId}`, customerId, fechaBaja, clave })
    const r = bajasTrasFalla([b('1', '2026-03-03', 'senal'), b('2', '2026-03-04'), b('3', '2026-02-02'), b('1', '2026-01-31'), b(null, '2026-02-02')], l, 0, HOY)
    expect([r.total, r.porMotivo, r.tras.map(x => [x.idBaja, x.dias])]).toEqual([5, 1, [['B1', 30]]])
  })
})

describe('para el Dashboard', () => {
  it('meses seguidos, también los vacíos y al cambiar de año', () => {
    const l = reportesPorMes([f('M1', '2025-12-31'), f('M1', '2026-03-01'), f('M1', '2026-03-10')], HOY, 4)
    expect(l.map(x => [x.mes, x.reportes])).toEqual([['2025-12', 1], ['2026-01', 0], ['2026-02', 0], ['2026-03', 2]])
    expect(l.at(-1).parcial).toBe(true)
    expect(reportesPorMes([], '2026-01-31', 12)[0].mes).toBe('2025-02')
  })
  it('usa los mismos números que Fallas y Soporte y deja de primera la más antigua', () => {
    const fallas = [f('M1', '2026-03-09', null, 'Sin señal', { idPantalla: 'M1-1' }), f('M2', '2025-10-01'), f('M1', '2026-03-01', '2026-03-03'), f('M1', '2025-11-20', '2025-11-20')]
    const d = paraDashboard({ fallas, pantallas: [], hoy: HOY, bajas: [{ idBaja: 'B1', customerId: '9', fechaBaja: '2026-02-01' }, { idBaja: 'B2', customerId: '8', fechaBaja: '2026-03-05' }, { idBaja: 'B3', customerId: '7', fechaBaja: '2026-04-01' }] })
    expect(d.abiertas.map(x => x.fecha)).toEqual(['2025-10-01', '2026-03-09'])
    expect([d.masAntigua, d.afectadas, d.recientes, d.antes, d.registros, d.promedio]).toEqual([160, 2, 2, 2, 3, 2])
    expect(d.ultimasBajas.map(b => b.idBaja)).toEqual(['B2', 'B1'])
  })
  it('sin fallas no inventa cifras', () => {
    const d = paraDashboard({ fallas: [], pantallas: [], bajas: [], hoy: HOY })
    expect([d.abiertas, d.masAntigua, d.promedio, d.tipos, d.trasFalla.total]).toEqual([[], null, null, [], 0])
  })
})
