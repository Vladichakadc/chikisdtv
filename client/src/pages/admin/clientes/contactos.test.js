import { describe, it, expect } from 'vitest'
import { leerVcf, cruzar, buscarContactos, armarCambio, invertir } from './contactos'

const tarjeta = (nombre, ...tels) => ['BEGIN:VCARD', 'VERSION:3.0', `FN:${nombre}`, ...tels.map(t => `TEL;type=CELL;type=VOICE;type=pref:${t}`), 'END:VCARD'].join('\r\n')
const cl = (customerId, nombre, apellido, mas = {}) => ({ customerId, nombre, apellido, pais: 'Colombia', movil: '', ...mas })

describe('leerVcf', () => {
  it('lee la exportación del iPhone: grupos, escapes, líneas partidas, fotos y varios números', () => {
    const v = ['BEGIN:VCARD', 'VERSION:3.0', 'N:Pérez\\, Jr;Ana;;;', 'FN:Ana Pér', ' ez', 'item1.TEL;type=pref:+57 601 123 4567', 'TEL;type=CELL:300 123 4567', 'TEL;type=CELL:300-123-4567',
      'PHOTO;ENCODING=b;TYPE=JPEG:/9j/TEL', ' TEL:999999999', 'END:VCARD', 'BEGIN:VCARD', 'FN:Sin teléfono', 'END:VCARD'].join('\r\n')
    expect(leerVcf(v)).toEqual([{ nombre: 'Ana Pérez', telefonos: [{ numero: '300 123 4567', celular: true }, { numero: '+57 601 123 4567', celular: false }] }])
  })
  it('lee la versión 2.1 de Android con tildes codificadas y la 4.0 con tel:', () => {
    const v = ['BEGIN:VCARD', 'VERSION:2.1', 'N;CHARSET=UTF-8;ENCODING=QUOTED-PRINTABLE:Mu=C3=B1oz;Jos=', '=C3=A9;;;', 'TEL;CELL:3001234567', 'END:VCARD', 'BEGIN:VCARD', 'VERSION:4.0', 'FN:Luz', 'TEL;VALUE=uri;TYPE="voice,cell":tel:+34-612-345-678;ext=1', 'END:VCARD'].join('\n')
    expect(leerVcf(v).map(c => [c.nombre, c.telefonos[0].numero])).toEqual([['José Muñoz', '3001234567'], ['Luz', '+34-612-345-678']])
  })
  it('un archivo que no es de contactos da lista vacía', () => {
    for (const x of ['', null, 'hola', 'BEGIN:VCARD']) expect(leerVcf(x)).toEqual([])
  })
})

describe('cruzar', () => {
  const c = (clientes, tarjetas, cuentas) => cruzar(leerVcf(tarjetas.join('\r\n')), clientes, cuentas)
  it('marca solo el nombre igual y único de un cliente sin teléfono', () => {
    const r = c([cl('1', 'Ana', 'Pérez'), cl('2', 'Luis', 'Gómez', { movil: '+57 ' })], [tarjeta('ana perez', '3001234567'), tarjeta('Luis Gomez Magis', '3011234567')])
    expect(r.listos.map(f => [f.id, f.opciones[0].formato])).toEqual([['1', '+57 300 123 4567']])
    expect(r.revisar.map(f => [f.id, f.motivo])).toEqual([['2', 'El nombre se parece, pero no es igual.']])
  })
  it('no marca nombres sueltos, varios números, números de otro cliente ni países dudosos', () => {
    const r = c([cl('1', 'Ana'), cl('2', 'Luis', 'Gómez'), cl('3', 'Eva', 'Ruiz'), cl('4', 'Dueño', 'Real', { movil: '3155555555' }), cl('5', 'Mar', 'Sol', { pais: 'España' })],
      [tarjeta('Ana', '3001234567'), tarjeta('Luis Gómez', '3011111111', '3022222222'), tarjeta('Eva Ruiz', '315 555 5555'), tarjeta('Mar Sol', '612345678')])
    expect(r.listos).toEqual([])
    expect(r.revisar.map(f => f.id).sort()).toEqual(['1', '2', '3', '5'])
    expect(r.revisar.find(f => f.id === '3').motivo).toContain('Dueño Real')
    expect(r.iguales).toBe(1)
  })
  it('dos clientes con el mismo nombre no se llevan el mismo contacto', () => {
    const r = c([cl('1', 'Ana', 'Ruiz'), cl('2', 'Ana', 'Ruiz')], [tarjeta('Ana Ruiz', '3001234567')])
    expect(r.listos).toEqual([]); expect(r.revisar).toHaveLength(2)
  })
  it('manda el teléfono de la cuenta: igual no se toca y distinto queda aparte', () => {
    const clientes = [cl('1', 'Ana', 'Ruiz', { movil: '3000000000' }), cl('2', 'Leo', 'Paz', { movil: '3009999999' }), cl('3', 'Iris', 'Mora')]
    const r = c(clientes, [tarjeta('Ana Ruiz', '+57 311 111 1111'), tarjeta('Leo Paz', '3112223344')], { 1: '3111111111' })
    expect(r.iguales).toBe(1)
    expect(r.distintos.map(f => f.id)).toEqual(['2'])
    expect(r.sin.map(f => f.id)).toEqual(['3'])
  })
  it('un número sin país reconocible no se propone', () => {
    expect(c([cl('1', 'Ana', 'Ruiz', { pais: '' })], [tarjeta('Ana Ruiz', '1234567')]).sin).toHaveLength(1)
  })
})

it('busca a mano por parte del nombre o del número', () => {
  const l = leerVcf([tarjeta('Doña Rosa Tienda', '3001234567'), tarjeta('Pedro', '3119998877')].join('\n'))
  expect(buscarContactos(l, 'rosa').map(x => x.nombre)).toEqual(['Doña Rosa Tienda'])
  expect(buscarContactos(l, '99988').map(x => x.nombre)).toEqual(['Pedro'])
  expect(buscarContactos(l, '')).toEqual([])
})

it('el cambio lleva el teléfono de la cuenta solo si ya existía, y se puede invertir', () => {
  const sin = armarCambio({ id: '1', movil: '', phone: '' }, '+57 300'), con = armarCambio({ id: '2', movil: 'a', phone: 'b' }, '+57 300')
  expect(sin.ahora).toEqual({ movil: '+57 300', phone: '' })
  expect(con.ahora).toEqual({ movil: '+57 300', phone: '+57 300' })
  expect(invertir([con])[0]).toEqual({ customerId: '2', antes: con.ahora, ahora: { movil: 'a', phone: 'b' } })
})
