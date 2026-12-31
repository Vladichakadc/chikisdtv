import { describe, it, expect } from 'vitest'
import { alternarPantallas, resumenOfrecido, hoyColombia, alternarModalidad, construirOferta, preciosBase, redondear500, estrategiaDe, DESCUENTO_MAXIMO } from './ofertaRetencion'

const planes = [
  { nombre: 'Plan Mensual 1 Pantalla', precio: 15000, numeroPantallas: 1 },
  { nombre: 'Plan Semestral 1 Pantalla', precio: 80000, numeroPantallas: 1 },
  { nombre: 'Plan Anual 1 Pantalla', precio: 150000, numeroPantallas: 1 },
  { nombre: 'Plan Mensual 2 Pantallas', precio: 25000, numeroPantallas: 2 },
]
const cand = (extra = {}) => ({
  nombre: 'Daniel Rangel', nickname: 'Daniel', categoria: 'economico', pantallas: 1, tipoPlan: 'Plan Mensual',
  ultimaVenta: { tipoPlan: 'Plan Mensual', precioVenta: 15000, fecha: '2026-06-02' }, ...extra,
})

describe('oferta de retención', () => {
  it('arma las tres modalidades con descuento redondeado y valor por mes', () => {
    const o = construirOferta(cand(), planes, { descuento: 20, hoy: '2026-11-19', vigenciaDias: 7 })
    expect(o.opciones.map(x => x.clave)).toEqual(['mensual', 'semestral', 'anual'])
    const anual = o.opciones.find(x => x.clave === 'anual')
    expect(anual.precio).toBe(120000)
    expect(anual.meses).toBe(14)
    expect(anual.porMes).toBe(8571)
    expect(anual.ahorroVsMensual).toBe(15000 * 14 - 120000)
    expect(o.validoHasta).toBe('2026-11-26')
  })
  it('respeta el precio que pagaba el cliente si es menor que el catálogo', () => {
    const { base, respetado } = preciosBase(cand({ ultimaVenta: { tipoPlan: 'Plan Mensual', precioVenta: 12000 } }), planes)
    expect(base.mensual).toBe(12000)
    expect(respetado.mensual).toBe(true)
  })
  it('usa las pantallas del cliente y omite modalidades sin precio', () => {
    const o = construirOferta(cand({ pantallas: 2, ultimaVenta: null, tipoPlan: 'Plan Mensual' }), planes, { descuento: 0, hoy: '2026-11-19' })
    expect(o.ofrecidas.map(x => x.clave)).toEqual(['mensual'])
    expect(o.ofrecidas[0].precio).toBe(25000)
    expect(o.opciones.map(x => x.precio)).toEqual([25000, null, null]) // sin precio: se puede escribir
  })
  it('el descuento nunca pasa del máximo', () => {
    const o = construirOferta(cand(), planes, { descuento: 80, hoy: '2026-11-19' })
    expect(o.descuento).toBe(DESCUENTO_MAXIMO)
  })
  it('el mensaje lleva nombre, último plan, precios tachados, medios de pago y fecha límite', () => {
    const { mensaje } = construirOferta(cand(), planes, { descuento: 20, recomendado: 'anual', hoy: '2026-11-19' })
    expect(mensaje).toContain('¡Hola Daniel!')
    expect(mensaje).toContain('*Plan Mensual*')
    expect(mensaje).toContain('~$150.000~ *$120.000*')
    expect(mensaje).toContain('para tu pantalla:')
    expect(mensaje).toContain('Nequi')
    expect(mensaje).toContain('Llave BreB')
    expect(mensaje).toContain('Solo hasta el 26 de noviembre')
    expect(mensaje).toMatch(/Anual\* \(12 meses \+ 2 de regalo 🎁\).*\n.*⭐ \*Recomendado\*/)
  })
  it('el mensaje lleva solo los planes marcados y destaca uno de ellos', () => {
    const o = construirOferta(cand(), planes, { descuento: 20, recomendado: 'anual', ofrecer: ['mensual', 'semestral'], hoy: '2026-11-19' })
    expect(o.opciones.length).toBe(3)
    expect(o.ofrecidas.map(x => x.clave)).toEqual(['mensual', 'semestral'])
    expect(o.ofrecidas.find(x => x.recomendado).clave).toBe('mensual') // el anual no va: se destaca el que ya tenía
    expect(o.mensaje).toContain('2️⃣ *Semestral*')
    expect(/Anual|anual/.test(o.mensaje)).toBe(false)
  })
  it('con un solo plan no numera, no recomienda ni pide elegir', () => {
    const { mensaje } = construirOferta(cand(), planes, { descuento: 20, recomendado: 'anual', ofrecer: ['anual'], hoy: '2026-11-19' })
    expect(mensaje).toContain('👉 *Anual*')
    expect(/1️⃣|⭐|que prefieres/.test(mensaje)).toBe(false)
    expect(mensaje).toContain('Respóndeme *VUELVO* y envíame')
  })
  it('marcar y desmarcar: siempre queda uno y conservan su orden', () => {
    expect(alternarModalidad(['anual'], 'mensual')).toEqual(['mensual', 'anual'])
    expect(alternarModalidad(['mensual', 'anual'], 'anual')).toEqual(['mensual'])
    expect(alternarModalidad(['anual'], 'anual')).toEqual(['anual'])
  })
  it('válida solo por hoy: vence el mismo día y el mensaje lo dice', () => {
    const o = construirOferta(cand(), planes, { descuento: 20, vigenciaDias: 0, hoy: '2026-12-31' })
    expect(o.validoHasta).toBe('2026-12-31')
    expect(o.mensaje).toContain('Solo por hoy, 31 de diciembre.* Mañana vuelve al precio normal')
    expect(o.mensaje).toContain('si regresas *hoy*')
    expect(/estos días|Solo hasta/.test(o.mensaje)).toBe(false)
  })
  it('hoy es el día de Colombia, no el del celular', () => {
    expect(hoyColombia(new Date('2027-01-01T05:30:00Z'))).toBe('2027-01-01') // 11:30 p. m. del 31 en Honduras
    expect(hoyColombia(new Date('2027-01-01T04:30:00Z'))).toBe('2026-12-31')
  })
  it('varias pantallas: un bloque por cantidad, numeración seguida y una sola destacada', () => {
    const o = construirOferta(cand(), planes, { descuento: 30, recomendado: 'anual', ofrecer: ['mensual', 'anual'], pantallas: [2, 1], hoy: '2026-12-31' })
    expect(o.ofrecidas.map(x => x.id)).toEqual(['1-mensual', '1-anual', '2-mensual']) // el anual de 2 no está en el catálogo
    expect(o.mensaje).toMatch(/📺 \*1 pantalla\*\n1️⃣ \*Mensual[^]*2️⃣ \*Anual[^]*📺 \*2 pantallas\*\n3️⃣ \*Mensual/)
    expect(o.mensaje.match(/⭐/g).length).toBe(1)
    expect(o.ofrecidas.find(x => x.recomendado).id).toBe('1-anual')
    expect(o.mensaje).toContain('con el número de la opción que prefieres')
    expect(o.mensaje).toContain('con *30% de descuento*:')
  })
  it('3 pantallas es cuenta dedicada, y el precio de siempre solo vale para las que tenía', () => {
    const c = cand({ ultimaVenta: { tipoPlan: 'Plan Mensual', precioVenta: 9000 } })
    const o = construirOferta(c, [...planes, { nombre: 'Plan Mensual 3 Pantallas', precio: 35000, numeroPantallas: 3 }], { descuento: 0, ofrecer: ['mensual'], pantallas: [1, 3], hoy: '2026-12-31' })
    expect(o.mensaje).toContain('📺 *3 pantallas (cuenta dedicada)*')
    expect(o.ofrecidas.map(x => [x.precio, x.respetado])).toEqual([[9000, true], [35000, false]])
  })
  it('un precio negociado manda, y el mensaje no promete un descuento que ya no es', () => {
    const o = construirOferta(cand(), planes, { descuento: 30, ofrecer: ['anual'], precios: { '1-anual': '95000' }, hoy: '2026-12-31' })
    expect(o.ofrecidas[0]).toMatchObject({ precio: 95000, sugerido: 105000, negociado: true, ahorroDescuento: 55000 })
    expect(o.mensaje).toContain('~$150.000~ *$95.000*')
    expect(/30%|descuento/.test(o.mensaje)).toBe(false)
    expect(o.mensaje).toContain('*precio especial de regreso*')
  })
  it('negociado igual o por encima del catálogo: no tacha ni habla de precio normal', () => {
    const { mensaje } = construirOferta(cand(), planes, { descuento: 30, ofrecer: ['anual'], precios: { '1-anual': 160000 }, hoy: '2026-12-31' })
    expect(/~|precio normal|descuento|precio especial/.test(mensaje)).toBe(false)
    expect(mensaje).toContain('*$160.000*')
  })
  it('se puede escribir el precio de un plan que no está en el catálogo; borrarlo vuelve al sugerido', () => {
    const op = { descuento: 0, ofrecer: ['anual'], pantallas: [2], hoy: '2026-12-31' }
    expect(construirOferta(cand(), planes, op).ofrecidas).toEqual([])
    expect(construirOferta(cand(), planes, { ...op, precios: { '2-anual': '200000' } }).ofrecidas[0].precio).toBe(200000)
    expect(construirOferta(cand(), planes, { ...op, pantallas: [1], precios: { '1-anual': '' } }).ofrecidas[0].precio).toBe(150000)
  })
  it('marcar pantallas y resumen para el historial', () => {
    expect(alternarPantallas([1], 3)).toEqual([1, 3])
    expect(alternarPantallas([1], 1)).toEqual([1])
    const largo = resumenOfrecido([1, 2, 3].flatMap(pantallas => ['Mensual', 'Semestral', 'Anual'].map(nombre => ({ nombre, pantallas }))))
    expect(largo).toBe('Mensual, Semestral, Anual · 1, 2 y 3 pantallas')
    expect(largo.length <= 60).toBe(true) // lo que guarda el servidor
    expect(resumenOfrecido([{ nombre: 'Anual', pantallas: 1 }])).toBe('Anual · 1 pantalla')
  })
  it('estrategia por motivo y utilidades', () => {
    expect(estrategiaDe()).toEqual(estrategiaDe('no_usa'))
    expect(estrategiaDe().descuento).toBe(DESCUENTO_MAXIMO)
    expect(estrategiaDe().recomendado).toBe('anual')
    expect(redondear500(13740)).toBe(13500)
  })
})
