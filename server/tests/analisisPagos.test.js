const { test } = require('node:test');
const assert = require('node:assert/strict');
const { calcularAnalisisPagos, medioNormal, familiaPlan } = require('../services/analisisPagos');

const v = (fecha, precioVenta, extra = {}) => ({ fecha, precioVenta, tipoPago: 'Renovacion', tipoPlan: 'Plan Mensual', medioPago: 'Nequi', customerId: '1', nickname: 'Ana', ...extra });

const ventas = [
  v('2025-10-05', 10000),
  v('2026-09-03', 20000, { customerId: '2' }),
  v('2026-10-02', 30000),
  v('2026-10-20', 60000, { tipoPago: 'Activacion Pantalla', customerId: '3', medioPago: 'Paypal', tipoPlan: 'Plan Anual' }),
  v('2026-10-21', 0, { tipoPago: 'Cortesia' }),
  v('2026-10-22', 99000, { tipoPago: 'Cambio de Plan' }),
  v('2026-11-03', 15000, { medioPago: null }),
  v('2026-11-25', 99999), // futuro respecto a hoy: no cuenta
]

test('resumen: último mes cerrado, mes en curso con proyección y 12 meses', () => {
  const r = calcularAnalisisPagos(ventas, { hoy: '2026-11-10' })
  assert.equal(r.corte, '2026-10')
  const u = r.resumen.ultimoMes
  assert.equal(u.ingresos, 189000) // el cambio de plan con valor suma
  assert.equal(u.ventas, 3) // la cortesía en $0 no cuenta como pago
  assert.equal(u.vsMesPrevio, 845) // 189k vs 20k
  assert.equal(u.vsAnioAnterior, 1790) // 189k vs 10k
  const c = r.resumen.enCurso
  assert.equal(c.ingresos, 15000)
  assert.equal(c.proyeccion, Math.round((15000 / 10) * 30))
  assert.equal(c.mismaAlturaMesAnterior, 30000) // octubre hasta el día 10
  assert.equal(r.resumen.doceMeses.ingresos, 224000) // dic-25 a hoy
  assert.equal(r.resumen.doceMeses.anterior.ingresos, 10000) // hasta el 10 de nov-25
  assert.equal(r.resumen.porTipo.activacion.ventas, 1)
  assert.equal(r.resumen.clientes.pagaron, 3)
  assert.equal(r.resumen.clientes.recurrentes, 1) // dos pagos: renovación y cambio de plan
})

test('distribución: medios (con USD), planes, día del mes y concentración', () => {
  const r = calcularAnalisisPagos(ventas, { hoy: '2026-11-10' })
  const d = r.distribucion.ultimos12
  assert.deepEqual(d.medios.map(m => m.nombre), ['Nequi', 'PayPal', 'Sin registrar'])
  assert.equal(d.usd.pct, 26.8)
  assert.equal(d.planes[0].nombre, 'Mensual')
  assert.equal(d.dias.find(x => x.tramo === '1 al 5').ventas, 3)
  assert.equal(d.clientes.top[0].ingresos, 144000)
  assert.equal(d.clientes.n80, 2)
  assert.equal(calcularAnalisisPagos(ventas, { hoy: '2026-11-10', filtros: { periodo: 'todo' } }).distribucion.seleccion.sinMedio.ventas, 1)
})

test('serie y estacionalidad marcan el mes en curso como parcial', () => {
  const r = calcularAnalisisPagos(ventas, { hoy: '2026-11-10' })
  assert.equal(r.serie.length, 24)
  assert.equal(r.serie.at(-1).parcial, true)
  assert.equal(r.serie.at(-2).renovacion, 30000)
  assert.equal(r.serie.at(-2).activacion, 60000)
  const e2026 = r.estacionalidad.find(e => e.anio === '2026')
  assert.equal(e2026.meses[10].parcial, true)
  assert.equal(e2026.meses[11], null)
  const comp = r.comparativo.find(c => c.anio === '2026')
  assert.equal(comp.puntos[9], 209000)
  assert.equal(comp.puntos[10], 224000) // con lo que va del mes
  assert.equal(comp.puntos[11], null)
})

test('normalización de medios y planes', () => {
  assert.equal(medioNormal('NU'), 'Nu')
  assert.equal(medioNormal('Wester Union'), 'Western Union')
  assert.equal(medioNormal(''), 'Sin registrar')
  assert.equal(familiaPlan('3+1 Mundial'), 'Promociones')
  assert.equal(familiaPlan('Plan Semestral'), 'Semestral')
})

test('filtros por variables: medio, tipo y plan afectan todo', () => {
  const r = calcularAnalisisPagos(ventas, { hoy: '2026-11-10', filtros: { medios: 'PayPal' } })
  assert.equal(r.resumen.ultimoMes.ingresos, 60000)
  assert.equal(r.resumen.doceMeses.ingresos, 60000)
  assert.deepEqual(r.distribucion.seleccion.medios.map(m => m.nombre), ['PayPal'])
  assert.ok(r.opciones.medios.includes('Nequi'), 'las opciones no se filtran')
  const t = calcularAnalisisPagos(ventas, { hoy: '2026-11-10', filtros: { tipos: ['renovacion'], planes: ['Mensual'] } })
  assert.equal(t.resumen.doceMeses.ingresos, 65000)
  assert.equal(t.resumen.porTipo.activacion.ventas, 0)
})

test('filtros de período: año y mes definen la selección, la serie y el mapa', () => {
  const r = calcularAnalisisPagos(ventas, { hoy: '2026-11-10', filtros: { anios: '2026', meses: '10' } })
  assert.equal(r.filtros.periodo, 'personalizado')
  assert.equal(r.seleccion.ingresos, 189000)
  assert.equal(r.seleccion.meses, 1)
  assert.deepEqual(r.serie.map(s => s.mes), ['2026-10'])
  assert.deepEqual(r.estacionalidad.map(e => e.anio), ['2026'])
  assert.equal(r.estacionalidad[0].meses[8], null) // septiembre fuera de la selección
  assert.equal(r.comparativo.length, 1)
  assert.deepEqual(r.comparativo[0].puntos.filter(p => p != null), [189000]) // solo octubre
  const todo = calcularAnalisisPagos(ventas, { hoy: '2026-11-10', filtros: { periodo: 'todo' } })
  assert.equal(todo.seleccion.ingresos, 10000 + 20000 + 30000 + 60000 + 99000 + 15000)
  assert.equal(todo.serie[0].mes, '2025-10')
  assert.equal(todo.serie.at(-1).mes, '2026-11')
})

test('normalizarFiltros limpia valores inválidos', () => {
  const { normalizarFiltros } = require('../services/analisisPagos')
  const f = normalizarFiltros({ anios: '2026,abc', meses: '0,3,13', periodo: 'raro' })
  assert.deepEqual(f.anios, ['2026'])
  assert.deepEqual(f.meses, [3])
  assert.equal(f.periodo, 'personalizado')
  assert.equal(normalizarFiltros({}).periodo, '12m')
})

test('selección: cifras del período y con qué se compara', () => {
  const con = (filtros) => calcularAnalisisPagos(ventas, { hoy: '2026-11-10', filtros }).seleccion
  const doce = con({})
  assert.equal(doce.ingresos, 224000)
  assert.equal(doce.clientes, 3)
  assert.equal(doce.porTipo.activacion.ingresos, 60000)
  assert.equal(doce.anterior.texto, 'los 12 meses anteriores, hasta la misma fecha')
  assert.equal(doce.anterior.ingresos, 10000)
  // Año en curso: contra el anterior hasta la misma fecha
  const ventasAnio = [v('2026-03-01', 100), v('2025-03-01', 40), v('2025-11-10', 5), v('2025-11-11', 999), v('2025-12-01', 999)]
  const anio = calcularAnalisisPagos(ventasAnio, { hoy: '2026-11-10', filtros: { anios: '2026' } }).seleccion
  assert.equal(anio.anterior.ingresos, 45)
  assert.equal(anio.anterior.texto, '2025 hasta la misma fecha')
  // Año cerrado: contra el anterior completo · varios años o todo: sin comparación
  assert.equal(calcularAnalisisPagos(ventasAnio, { hoy: '2027-02-01', filtros: { anios: '2026' } }).seleccion.anterior.ingresos, 2043)
  assert.equal(con({ anios: '2025,2026' }).anterior, null)
  assert.equal(con({ periodo: 'todo' }).anterior, null)
})

test('tipo de cliente: se normaliza, se filtra y sale en la distribución', () => {
  const conTipo = [v('2026-10-02', 100, { tipoPantalla: 'individual ' }), v('2026-10-03', 200, { tipoPantalla: 'Individual' }), v('2026-10-04', 400, { tipoPantalla: 'Revendedor' }), v('2026-10-05', 50)]
  const r = calcularAnalisisPagos(conTipo, { hoy: '2026-11-10' })
  assert.deepEqual(r.distribucion.seleccion.tiposCliente.map(t => [t.nombre, t.ingresos]), [['Revendedor', 400], ['Individual', 300], ['Sin tipo', 50]])
  const f = calcularAnalisisPagos(conTipo, { hoy: '2026-11-10', filtros: { clientes: 'Individual' } })
  assert.equal(f.seleccion.ingresos, 300)
  assert.equal(f.opciones.clientes.length, 3)
})

test('día por día: salen todos los días, también sin pagos, y suman lo del mes', () => {
  const v = [['2026-11-02', 10000], ['2026-11-02', 5000], ['2026-11-09', 20000], ['2026-10-05', 7000], ['2026-10-31', 1000]].map(([fecha, precioVenta], i) => ({ fecha, precioVenta, tipoPago: 'Renovacion', tipoPlan: 'Plan Mensual', customerId: String(i) }))
  const d = calcularAnalisisPagos(v, { hoy: '2026-11-10' }).diario
  assert.deepEqual([d.desde, d.hasta, d.dias.length], ['2026-10-12', '2026-11-10', 30])
  assert.deepEqual(d.dias.find(x => x.fecha === '2026-11-02'), { fecha: '2026-11-02', ingresos: 15000, ventas: 2 })
  assert.equal(d.dias.reduce((s, x) => s + x.ingresos, 0), 36000)
  // Con un mes elegido, ese mes entero; el que va en curso, hasta hoy
  const oct = calcularAnalisisPagos(v, { hoy: '2026-11-10', filtros: { anios: '2026', meses: '10' } }).diario
  assert.deepEqual([oct.desde, oct.hasta, oct.dias.reduce((s, x) => s + x.ingresos, 0)], ['2026-10-01', '2026-10-31', 8000])
  assert.equal(calcularAnalisisPagos(v, { hoy: '2026-11-10', filtros: { anios: '2026' } }).diario.hasta, '2026-11-10')
  assert.deepEqual(calcularAnalisisPagos([], { hoy: '2026-11-10', filtros: { anios: '2026' } }).diario.dias, [])
})

test('por país: junta las formas de escribirlo y no pierde a quien no tiene ficha', () => {
  const v = ['1', '2', '3'].map((customerId, i) => ({ fecha: '2026-11-02', precioVenta: 10000 * (i + 1), tipoPago: 'Renovacion', customerId }))
  const p = calcularAnalisisPagos(v, { hoy: '2026-11-10', fichas: [{ customerId: 1, pais: 'honduras' }, { customerId: '2', pais: 'Honduras ' }] }).distribucion.seleccion.paises
  assert.deepEqual(p.map(x => [x.nombre, x.ingresos]), [['Honduras', 30000], ['Sin país', 30000]])
})
