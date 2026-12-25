import { describe, it, expect } from 'vitest'
import { createRequire } from 'node:module'
import { unirConServicio } from './resumenClientes'
import { CANALES, canalDe } from '../../../config/canales'
import {
  prepararClientes, filtrarClientes, opcionesClientes, agrupar, porEstado, porTipo, porUltimoPago, mejoresClientes, quienRefiere, porCanal, SIN_FILTROS,
} from './analisisClientes'

const c = (customerId, nombre, ciudad, tipoCliente, extra = {}) => ({ customerId, nombre, apellido: '', pais: 'Colombia', ciudad, tipoCliente, genero: 'F', ...extra })
const filas = prepararClientes(unirConServicio([
  c('1', 'Ana', 'Bogotá', 'Final'),
  c('2', 'Beto', 'bogota', 'Revendedor', { referido: '1', genero: 'M' }),
  c('3', 'Ana', 'Bogotá', 'final ', { referido: '1', pais: 'colombia' }),
  c('4', 'Caro', '', 'Prueba', { referido: 'Instagram', genero: '', pais: null }),
], {
  1: { estado: 'activo', pantallas: 2, recaudo12m: 100, diasSinPagar: 30 },
  2: { estado: 'vencido', pantallas: 5, recaudo12m: 300, diasSinPagar: 31 },
  3: { estado: 'por_vencer', pantallas: 1, recaudo12m: 0, diasSinPagar: 400 },
}))

it('une las formas de escribir una ciudad, país o tipo', () => {
  expect(agrupar(filas, '_ciudad').map(g => [g.nombre, g.clientes])).toEqual([['Bogotá', 3], ['Sin ciudad', 1]])
  expect(agrupar(filas, '_pais').map(g => [g.nombre, g.clientes])).toEqual([['Colombia', 3], ['Sin país', 1]])
})

describe('filtros', () => {
  it('combinan varias opciones y filtros', () => {
    expect(filtrarClientes(filas, SIN_FILTROS)).toHaveLength(4)
    expect(filtrarClientes(filas, { ...SIN_FILTROS, estados: ['Activos', 'Vencidos'] })).toHaveLength(2)
    expect(filtrarClientes(filas, { ...SIN_FILTROS, ciudades: ['Bogotá'], generos: ['Femenino'], referidos: ['Con referido'] }).map(r => r.customerId)).toEqual(['3'])
  })
  it('opciones: estados en su orden y vacíos al final', () => {
    const o = opcionesClientes(filas)
    expect(o.estados).toEqual(['Activos', 'Por vencer', 'Vencidos', 'Sin servicio'])
    expect(o.paises).toEqual(['Colombia', 'Sin país'])
    expect(o.generos).toEqual(['Femenino', 'Masculino', 'Sin dato'])
  })
})

it('estado y tipo: suman todos los clientes, con color fijo', () => {
  expect(porEstado(filas).map(e => e.clientes)).toEqual([1, 1, 1, 1])
  expect(porTipo(filas).map(t => [t.nombre, t.clientes, t.recaudo])).toEqual([['Final', 2, 100], ['Revendedor', 1, 300], ['Otro o sin tipo', 1, 0]])
  expect(agrupar(filas, '_pais')[0]).toMatchObject({ conServicio: 3, pantallas: 8, recaudo: 400, Vencidos: 1 })
})

it('último pago: límites de los tramos y clientes sin pagos', () => {
  expect(porUltimoPago(filas).map(t => t.clientes)).toEqual([1, 1, 0, 0, 1, 1])
})

it('mejores clientes: concentración y nombres repetidos con ID', () => {
  const m = mejoresClientes(filas, 1)
  expect(m.top.map(x => x.nombre)).toEqual(['Beto'])
  expect(m.pct).toBe(75)
  expect(mejoresClientes(filas).top[1].nombre).toBe('Ana (1)')
  expect(mejoresClientes([])).toEqual({ top: [], pct: null })
})

it('quién refiere: muestra el nombre del cliente o el texto guardado', () => {
  expect(quienRefiere(filas).map(g => [g.nombre, g.clientes])).toEqual([['Ana (1)', 2], ['Instagram', 1]])
})

describe('cómo llegó el cliente', () => {
  it('misma lista que el servidor', () => {
    expect(CANALES).toEqual(createRequire(import.meta.url)('../../../../../server/utils/canales.js').CANALES)
  })
  it('lo anotado manda; si no, se deduce del referido', () => {
    expect([{ canal: 'TikTok', referido: '1' }, { referido: '1' }, { referido: 'instagram' }, { canal: '', referido: null }].map(canalDe))
      .toEqual(['TikTok', 'Referido', 'Instagram', 'Sin registrar'])
  })
  it('compara medios sin contar a los que no tienen el dato', () => {
    expect(porCanal(filas).map(c => [c.nombre, c.clientes, c.pctServicio, c.porCliente])).toEqual([['Referido', 2, 100, 150], ['Instagram', 1, 0, 0]])
  })
})
