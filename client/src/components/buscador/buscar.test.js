import { describe, expect, it } from 'vitest'
import { paginas } from '../../layouts/navegacion'
import { FRECUENTES, OTROS_NOMBRES, buscar, conGarantia, detalleCliente, detalleCuenta, detalleEquipo, tono } from './buscar'

const c = (id, nombre, x) => ({ id, nombre, telefono: '', nicks: [], pantallas: [], dias: null, ...x })
const datos = {
  clientes: [c('101', 'Abel Ramírez', { telefono: '573001112233', nicks: ['abelr'], pantallas: ['M12-1'], dias: 3 }), c('102', 'Ana Vélez'), c('103', 'Mariana Abello', { nicks: ['casa2'] }), c('104', 'Ana Ramírez')],
  cuentas: [{ id: 'M012', dias: -1, ocupadas: 4, libres: 0 }, { id: 'M002', dias: 9, ocupadas: 1, libres: 1 }, { id: 'M121', dias: null, ocupadas: 0, libres: 5 }],
  equipos: [{ serial: 'G070-VM12 3456', equipo: 'Fire TV Stick 4K', estado: 'Vendido', customerId: '101', cliente: 'Abel Ramírez', fecha: '2026-03-12', garantia: '2027-03-12' }, { serial: 'G0709', equipo: 'Fire TV Stick HD', estado: 'En Bodega' }],
}
const nombres = (q) => buscar(q, datos).clientes.map(x => x.nombre)

describe('clientes', () => {
  it('por nombre, apellido, los dos, y como suenan', () => {
    expect(nombres('abel')).toEqual(['Abel Ramírez', 'Mariana Abello'])
    expect(nombres('ramirez ana')).toEqual(['Ana Ramírez'])
    expect(nombres('belez')).toEqual(['Ana Vélez'])
    expect(nombres('RAMIRES')).toEqual(['Abel Ramírez', 'Ana Ramírez'])
  })
  it('por ID, teléfono o nickname', () => {
    expect(nombres('102')).toEqual(['Ana Vélez'])
    expect(nombres('300 111')).toEqual(['Abel Ramírez'])
    expect(nombres('casa2')).toEqual(['Mariana Abello'])
    expect(nombres('57')).toEqual([]) // muy corto: saldrían todos
  })
})

describe('cuentas y páginas', () => {
  it('"m12" encuentra M012 primero, también por su pantalla', () => {
    expect(buscar('m12', datos).cuentas.map(x => x.id)).toEqual(['M012', 'M121'])
    expect(buscar('M12-3', datos).cuentas.map(x => x.id)).toEqual(['M012'])
    expect(buscar('m012', datos).cuentas.map(x => x.id)).toEqual(['M012'])
    expect(buscar('m 2', datos).cuentas.map(x => x.id)).toEqual(['M002'])
  })
  it('una página por su nombre o por lo que hay en ella', () => {
    expect(buscar('bajas').paginas[0].label).toBe('Bajas')
    expect(buscar('contraseña').paginas.map(p => p.label)).toContain('Seguridad')
    expect(buscar('recargas').paginas[0].label).toBe('Proyección de Recargas')
    expect(buscar('gastos').paginas[0].label).toBe('Gastos y Metas')
  })
  it('todas las páginas del menú tienen otras palabras, y ninguna sobra', () => {
    expect(Object.keys(OTROS_NOMBRES).sort()).toEqual(paginas.map(p => p.to).sort())
    expect(FRECUENTES.every(Boolean)).toBe(true)
  })
  it('sin escribir nada no busca', () => expect(buscar('  ', datos)).toEqual({ paginas: [], clientes: [], cuentas: [], equipos: [] }))
})

describe('equipos y clientes que se fueron', () => {
  const seriales = (q) => buscar(q, datos).equipos.map(x => x.serial)
  it('por el serial entero, su comienzo o un pedazo, con o sin guiones', () => {
    expect(seriales('g070vm123456')).toEqual(['G070-VM12 3456'])
    expect(seriales('G070')).toEqual(['G070-VM12 3456', 'G0709'])
    expect(seriales('3456')).toEqual(['G070-VM12 3456'])
    expect(seriales('g07')).toEqual([])
    expect(seriales('bajas')).toEqual([])
  })
  it('dice a quién se vendió y si tiene garantía', () => {
    const [vendido, bodega] = datos.equipos
    expect(detalleEquipo(vendido, '2027-03-12')).toBe('Vendido a Abel Ramírez el 12 mar 2026 · garantía hasta el 12 mar 2027')
    expect(detalleEquipo(vendido, '2027-03-13')).toBe('Vendido a Abel Ramírez el 12 mar 2026 · garantía vencida el 12 mar 2027')
    expect(detalleEquipo(bodega)).toBe('En bodega, sin vender')
    expect(conGarantia(bodega)).toBe(false)
  })
  it('primero quien tiene servicio, y dice cuándo se fue', () => {
    const l = [c('1', 'Ana Ruiz', { baja: { fecha: '2026-10-05', motivo: 'Precio' } }), c('2', 'Ana Soto', { pantallas: ['M1-1'], dias: 4 })]
    expect(buscar('ana', { clientes: l }).clientes.map(x => x.id)).toEqual(['2', '1'])
    expect(detalleCliente(l[0])).toBe('Se fue el 5 oct 2026 · Precio')
  })
})

it('dice el estado con palabras', () => {
  expect(detalleCliente(datos.clientes[0])).toBe('1 pantalla · vence en 3 días')
  expect(detalleCliente(datos.clientes[1])).toBe('Sin servicio')
  expect(datos.cuentas.map(detalleCuenta)).toEqual(['venció ayer · 4 en uso · sin cupo', 'vence en 9 días · 1 en uso · 1 libre', '0 en uso · 5 libres'])
  expect([-1, 0, 7, 8, null].map(tono)).toEqual(['mal', 'ojo', 'ojo', 'bien', null])
})
