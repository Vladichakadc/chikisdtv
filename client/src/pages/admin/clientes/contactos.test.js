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
  it('marca nombre y apellido aunque el contacto traiga palabras del negocio', () => {
    const r = c([cl('1', 'Ana', 'Pérez'), cl('2', 'Luis', 'Gómez', { movil: '+57 ' })], [tarjeta('ana perez', '3001234567'), tarjeta('Luis Gomez Magis', '3011234567')])
    expect(r.listos.map(f => [f.id, f.opciones[0].formato, f.marcado])).toEqual([['1', '+57 300 123 4567', true], ['2', '+57 301 123 4567', true]])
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
    expect(r.distintos.map(f => [f.id, f.marcado])).toEqual([['2', true]])
    expect(r.sin.map(f => f.id)).toEqual(['3'])
  })
  it('reconoce lo que se agrega al guardar, otra ortografía y un segundo nombre', () => {
    for (const n of ['Abel Ramírez Magistc', 'Abel Ramirez FlujoTV', 'AbelRamirez Magistv 2', 'Magidtv Ramires Abel', 'Abel José Ramírez', 'Cliente Abel Ramírez España']) {
      expect(c([cl('1', 'Abel', 'Ramírez')], [tarjeta(n, '3001234567')]).listos, n).toHaveLength(1)
    }
    expect(c([cl('1', 'Abel José', 'Ramírez Gómez')], [tarjeta('Abel Ramírez Magistv', '3001234567')]).listos).toHaveLength(1)
    expect(c([cl('1', 'Abel Ramírez', null)], [tarjeta('Abel Ramírez Flujo TV', '3001234567')]).listos).toHaveLength(1)
  })
  it('lo que puede ser otra persona no se marca', () => {
    const motivo = (cliente, n) => { const r = c([cliente], [tarjeta(n, '3001234567')]); expect(r.listos, n).toEqual([]); return r.revisar[0]?.motivo }
    expect(motivo(cl('1', 'Abel', 'Ramírez'), 'Abel Magistv')).toBe('Solo coincide el nombre.')
    expect(motivo(cl('1', 'Abel', 'Ramírez'), 'Esposa Abel Ramírez')).toContain('se parece')
    expect(motivo(cl('1', 'Juan Carlos', 'Pérez'), 'Juan David Pérez')).toContain('se parece')
    expect(motivo(cl('1', 'Mario', 'Ruiz'), 'María Ruiz')).toBeUndefined()
    expect(motivo(cl('1', 'Abel', 'Ramírez'), 'Abel Torres')).toBeUndefined()
    expect(motivo(cl('1', 'Abel', 'Ramírez'), 'Magistv')).toBeUndefined()
  })
  it('entre un celular y un fijo toma el celular; entre dos celulares pregunta', () => {
    expect(c([cl('1', 'Ana', 'Ruiz')], [tarjeta('Ana Ruiz', '+57 601 123 4567', '3001234567')]).listos[0].opciones.map(o => o.numero)).toEqual(['573001234567'])
    expect(c([cl('1', 'Ana', 'Ruiz')], [tarjeta('Ana Ruiz', '3001234567'), tarjeta('Ana Ruiz Magistv', '3101234567')]).revisar.map(f => f.opciones.map(o => o.contacto))).toEqual([['Ana Ruiz Magistv', 'Ana Ruiz']])
  })
  it('un reemplazo dudoso queda sin marcar', () => {
    const uno = [cl('1', 'Ana', 'Ruiz', { movil: '3009999999' })]
    const r = c(uno, [tarjeta('Ana Ruiz Magistv', '3001234567'), tarjeta('Tienda', '3009999999')])
    expect(r.distintos[0]).toMatchObject({ marcado: false, motivo: 'El número que tiene hoy está en tu celular como Tienda.' })
    expect(c(uno, [tarjeta('Ana Ruiz', '3001234567'), tarjeta('Ana Ruiz Magistv', '3009999999')]).iguales).toBe(1)
    expect(c(uno, [tarjeta('Ana Magistv', '3001234567')]).distintos).toEqual([])
  })
  it('sin teléfono: lista posibles por apellido, nombre o primeras 4 letras, sin marcar ninguno', () => {
    const r = c([cl('1', 'Fernanda', 'Castillo')], [tarjeta('Pedro Castillo', '3001111111'), tarjeta('Fernanda Torres Magistv', '3002222222'), tarjeta('Fer Casa', '3003333333'), tarjeta('Fernando Gil', '3004444444'), tarjeta('Luis Castro', '3005555555'), tarjeta('Magistv 4', '3006666666'), tarjeta('Marta Vega', '3007777777')])
    expect(r.posibles[0].marcado).toBeUndefined()
    expect(r.posibles[0].posibles.map(o => [o.contacto, o.porque])).toEqual([['Fernanda Torres Magistv', 'Coincide el nombre'], ['Pedro Castillo', 'Coincide el apellido'], ['Luis Castro', 'Empieza con las mismas letras'], ['Fernando Gil', 'Empieza con las mismas letras']])
    expect(r.sin).toEqual([])
  })
  it('una palabra poco común en la agenda sale antes que un apellido muy repetido', () => {
    const r = c([cl('1', 'Rosaura', 'Mejía')], [...['Ana', 'Beto', 'Caro', 'Dani', 'Eva'].map((n, i) => tarjeta(`${n} Mejía`, `300111000${i}`)), tarjeta('Doña Rosaura tienda', '3002222222')])
    expect(r.posibles[0].posibles[0].contacto).toBe('Doña Rosaura tienda')
  })
  it('los posibles que ya son de otro cliente van al final y avisan; quien ya tiene teléfono no los trae', () => {
    const r = c([cl('1', 'Ana', 'Mora'), cl('2', 'Eva', 'Mora', { movil: '3001111111' })], [tarjeta('Eva Mora', '3001111111'), tarjeta('Zoe Mora', '3002222222')])
    expect(r.posibles[0].posibles.map(o => [o.contacto, o.deOtro])).toEqual([['Zoe Mora', ''], ['Eva Mora', 'Eva Mora']])
    expect(r.iguales).toBe(1)
  })
  it('para revisar también trae otros posibles, sin repetir la sugerencia', () => {
    const r = c([cl('1', 'Abel', 'Ramírez')], [tarjeta('Abel Magistv', '3001111111'), tarjeta('Rosa Ramires', '3002222222')])
    expect(r.revisar[0].posibles.map(o => o.contacto)).toEqual(['Rosa Ramires'])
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
