import { describe, it, expect } from 'vitest'
import { tipoDePago, cuentasDe, atajos, seleccionInicial, armarComprobante, encabezadoAviso, encabezadoServicio, fechaClara, mesesDeServicio, periodoDe, planParaCliente } from './comprobante'

const pago = (idVM, precioVenta, extra = {}) => ({ idVM, precioVenta, fecha: '2026-12-20', tipoPago: 'Renovacion', tipoPlan: 'Plan Mensual', medioPago: 'Nequi', ...extra })
const p = (idPantalla, dias, elPago, extra = {}) => ({ idPantalla, nickname: idPantalla, pantallas: 1, dias, debe: false, pago: elPago, ...extra })
const row = { idPantalla: 'A', nickname: 'Ana' }
const detalle = [
  p('B', 30, pago('V2', 20000), { pantallas: 2 }),
  p('A', 10, pago('V1', 15000)),
  p('C', -5, pago('V3', 30000, { fecha: '2026-10-01' })),
  p('D', 40, pago('V4', 50000), { debe: true }),
  p('E', 0, pago('V5', 5000)),
  p('F', 20, null),
]
const cuentas = cuentasDe(row, { pantallasDetalle: detalle })
const armar = (ids) => armarComprobante(cuentas, new Set(ids))

it('tipo de comprobante según el tipo de pago guardado', () => {
  expect(['Activacion Pantalla', 'Activacion', 'Renovacion', 'Cambio de Plan', 'Cortesia', 'Otro', null].map(tipoDePago))
    .toEqual(['activacion', 'activacion', 'renovacion', 'renovacion', 'cortesia', 'pago', 'pago'])
})

describe('textos para el cliente', () => {
  it('el plan se dice en meses, sin nombres internos', () => {
    expect(planParaCliente('Retención 6 Meses + 1 gratis', 7)).toBe('6 meses + 1 mes gratis')
    expect(planParaCliente('3+1 Mundial')).toBe('3 meses + 1 mes gratis')
    expect(planParaCliente('7 MESES + 1 MES GRATIS')).toBe('7 meses + 1 mes gratis')
    expect(planParaCliente('Plan Mensual', 1)).toBe('Mensual')
    expect(planParaCliente('Plan Especial')).toBe('Especial')
    expect(planParaCliente(null)).toBe('Servicio de TV')
  })
  it('el regalo de Semestral y Anual solo aparece si las fechas lo incluyen', () => {
    expect([planParaCliente('Plan Semestral', 7), planParaCliente('Plan Semestral', 6), planParaCliente('Plan Anual', 14), planParaCliente('Plan Anual', null)])
      .toEqual(['6 meses + 1 mes gratis', 'Semestral', '12 meses + 2 meses gratis', 'Anual'])
  })
  it('fechas con el mes en letras y meses completos de servicio', () => {
    expect([fechaClara('2026-10-11'), fechaClara('2027-05-01 00:00:00'), fechaClara(null)]).toEqual(['11 oct 2026', '1 may 2027', '—'])
    expect([mesesDeServicio('2026-10-11', '2027-05-11'), mesesDeServicio('2026-01-31', '2026-02-28'), mesesDeServicio('2026-10-11', '2026-10-30'), mesesDeServicio('2026-10-11', '2027-05-25'), mesesDeServicio(null, '2027-05-11')])
      .toEqual([7, 1, null, null, null])
  })
})

describe('inicio y fin', () => {
  const de = (inicioPlan, finPlan, tipoPlan = 'Plan Semestral') => periodoDe({ inicioPlan, finPlan, pago: { tipoPlan } })
  it('usa las fechas del Planificador', () => {
    expect(de('2026-10-11', '2027-05-11 00:00:00')).toEqual({ inicio: '2026-10-11', fin: '2027-05-11', calculada: null })
  })
  it('si falta una, la calcula con los meses del plan y lo avisa', () => {
    expect(de(null, '2027-05-11')).toEqual({ inicio: '2026-10-11', fin: '2027-05-11', calculada: 'inicio' })
    expect(de('2026-10-11', null, 'Retención 6 Meses + 1 gratis')).toMatchObject({ fin: '2027-05-11', calculada: 'fin' })
    expect(de(null, '2027-01-31', 'Plan Mensual').inicio).toBe('2026-12-31')
  })
  it('sin fechas o con un plan sin duración conocida no inventa', () => {
    expect(de(null, null)).toEqual({ inicio: null, fin: null, calculada: null })
    expect(de(null, '2027-05-11', 'Plan Especial')).toEqual({ inicio: null, fin: '2027-05-11', calculada: null })
  })
})

describe('selección', () => {
  it('la pantalla abierta va primero y se incluyen las vigentes con pago', () => {
    expect(cuentas[0].idPantalla).toBe('A')
    expect([...seleccionInicial(cuentas)].sort()).toEqual(['A', 'B', 'E'])
  })
  it('desde una pantalla vencida el comprobante es un aviso solo con las vencidas', () => {
    const c = cuentasDe({ idPantalla: 'C' }, { pantallasDetalle: [detalle[2], detalle[0], p('G', -1, pago('V9', 9000))] })
    const r = armarComprobante(c, seleccionInicial(c))
    expect(r.incluidas.map(x => x.idPantalla)).toEqual(['C', 'G'])
    expect(r.aviso).toBe(true)
    expect(armarComprobante(c, new Set(['C', 'B'])).aviso).toBe(false)
  })
  it('encabezado del aviso según cuántas cuentas y fechas', () => {
    const x = (dias, fin) => ({ dias, periodo: { fin } })
    expect(encabezadoAviso([x(-14, '2026-12-11')])).toEqual({ titulo: 'Tu plan venció hace 14 días', fecha: '11 dic 2026' })
    expect(encabezadoAviso([x(-1, '2026-12-24'), x(-1, '2026-12-24')]).titulo).toBe('Tus 2 planes vencieron ayer')
    expect(encabezadoAviso([x(-1, '2026-12-24'), x(-3, '2026-12-22')])).toEqual({ titulo: 'Tienes 2 planes vencidos', fecha: 'Desde el 22 dic 2026' })
  })
  it('atajos: todas, vigentes, del mismo día y solo esta', () => {
    const a = atajos(cuentas)
    expect(a.todas).toEqual(['A', 'B', 'C', 'D', 'E', 'F'])
    expect(a.mismoDia).toEqual(['A', 'B', 'D', 'E'])
    expect(a.esta).toEqual(['A'])
  })
})

describe('comprobante', () => {
  it('suma todas las cuentas elegidas, incluso vencidas o con deuda', () => {
    expect(armar(['A', 'B', 'C', 'D', 'E'])).toMatchObject({ total: 120000, pantallas: 6, tipo: 'renovacion', fechas: ['2026-10-01', '2026-12-20'] })
    expect(armar(['A']).total).toBe(15000)
  })
  it('una cuenta sin pago se puede agregar: sale sin valor y no cambia el total ni el tipo', () => {
    expect(armar(['A', 'F'])).toMatchObject({ total: 15000, tipo: 'renovacion', mixto: false, sinPago: false, fechas: ['2026-12-20'] })
    expect(armar(['A', 'F']).incluidas).toHaveLength(2)
  })
  it('cliente sin ningún pago: se arma con sus cuentas vigentes y no dice que pagó', () => {
    const c = cuentasDe(row, { pantallasDetalle: [p('A', 10, null, { finPlan: '2027-01-09' }), p('B', 10, null, { finPlan: '2027-01-09' }), p('C', -3, null)] })
    const r = armarComprobante(c, seleccionInicial(c))
    expect(r.incluidas.map(x => x.idPantalla)).toEqual(['A', 'B'])
    expect(r).toMatchObject({ sinPago: true, tipo: 'servicio', total: 0, aviso: false })
    expect(encabezadoServicio(r.incluidas)).toEqual({ titulo: 'Datos de tus cuentas', fecha: 'Vigente hasta el 9 ene 2027' })
    expect(armarComprobante(c, new Set()).sinPago).toBe(true)
    expect(armarComprobante(c, new Set(['C'])).aviso).toBe(true)
  })
  it('una venta compartida por dos cuentas se suma una vez', () => {
    const c = cuentasDe(row, { pantallasDetalle: [p('A', 5, pago('V1', 15000)), p('B', 5, pago('V1', 15000))] })
    const r = armarComprobante(c, new Set(['A', 'B']))
    expect(r.total).toBe(15000)
    expect(r.incluidas.map(x => x.repetida)).toEqual([false, true])
  })
  it('activación, y mixto cuando hay de los dos tipos', () => {
    const c = cuentasDe(row, { pantallasDetalle: [p('A', 5, pago('V1', 1, { tipoPago: 'Activacion Pantalla' })), p('B', 5, pago('V2', 2))] })
    expect(armarComprobante(c, new Set(['A']))).toMatchObject({ tipo: 'activacion', mixto: false })
    expect(armarComprobante(c, new Set(['A', 'B']))).toMatchObject({ tipo: 'pago', mixto: true })
  })
  it('sin Customer ID usa la pantalla abierta con su último pago', () => {
    const c = cuentasDe({ ...row, duracionReal: null }, { pago: pago('V9', 7000) })
    expect(armarComprobante(c, seleccionInicial(c)).total).toBe(7000)
  })
})
