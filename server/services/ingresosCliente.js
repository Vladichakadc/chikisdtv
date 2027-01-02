// Cuánto ha pagado cada cliente en todo el historial (detalle del ARPU), por
// licencias, por equipos o por las dos.
const { Op, col, fn, where: comparar } = require('sequelize');
const { Venta, VentaEquipo } = require('../models');
const { esPago } = require('../utils/ingresos');
const { conLinea, equiposVendidos, leerLinea } = require('./lineas');

const SIN_ID = 'SIN_ID';
const idDe = (v) => String(v.customerId ?? '').trim() || SIN_ID;

function calcularIngresosCliente(ventas) {
  const porCliente = new Map();
  for (const v of ventas) {
    const id = idDe(v);
    if (!porCliente.has(id)) porCliente.set(id, { customerId: id, nombre: '', apellido: '', nickname: '', totalIngresos: 0, numVentas: 0, ultimaCompra: null });
    const e = porCliente.get(id);
    e.totalIngresos += Number(v.precioVenta) || 0;
    e.numVentas += 1;
    if (!e.ultimaCompra || (v.fecha && v.fecha > e.ultimaCompra)) {
      e.ultimaCompra = v.fecha || e.ultimaCompra;
      for (const k of ['nombre', 'apellido', 'nickname']) if (v[k]) e[k] = v[k];
    }
  }
  const total = [...porCliente.values()].reduce((s, e) => s + e.totalIngresos, 0);
  const clientes = [...porCliente.values()].map(e => ({
    customerId: e.customerId,
    cliente: e.customerId === SIN_ID ? 'Sin cliente registrado' : [e.nombre, e.apellido].filter(Boolean).join(' ').trim() || e.nickname || e.customerId,
    nickname: e.nickname,
    numVentas: e.numVentas,
    totalIngresos: Math.round(e.totalIngresos),
    ticketPromedio: Math.round(e.totalIngresos / e.numVentas),
    ultimaCompra: e.ultimaCompra,
    pctTotal: total > 0 ? Number(((e.totalIngresos / total) * 100).toFixed(2)) : 0,
  })).sort((a, b) => b.totalIngresos - a.totalIngresos);
  // Los pagos sin cliente registrado se listan juntos, pero no son un cliente
  const conId = clientes.filter(c => c.customerId !== SIN_ID);
  return {
    totalIngresos: Math.round(total), numClientes: conId.length,
    arpu: conId.length ? Math.round(conId.reduce((s, c) => s + c.totalIngresos, 0) / conId.length) : 0,
    clientes,
  };
}

async function ingresosPorCliente(linea) {
  const [ventas, equipos] = await Promise.all([
    Venta.findAll({ attributes: ['customerId', 'nombre', 'apellido', 'nickname', 'precioVenta', 'fecha', 'tipoPago'], raw: true }), equiposVendidos(),
  ]);
  const l = leerLinea(linea);
  return { linea: l, ...calcularIngresosCliente(conLinea(l, ventas.filter(esPago), equipos)) };
}

async function ventasDelCliente(customerId, linea) {
  const deId = (id) => comparar(fn('trim', col('customerId')), id);
  const where = customerId === SIN_ID ? { [Op.or]: [{ customerId: null }, deId('')] } : deId(customerId);
  const [ventas, equipos] = await Promise.all([Venta.findAll({ where, raw: true }), VentaEquipo.findAll({ where, raw: true })]);
  const fila = (v, propio) => ({ idVM: v.idVM, fecha: v.fecha, precioVenta: Math.round(Number(v.precioVenta) || 0), nickname: v.nickname, cuenta: v.cuenta || v.cuentaId || '', medioPago: v.medioPago, ...propio });
  return conLinea(leerLinea(linea),
    ventas.map(v => fila(v, { linea: 'licencias', tipoPago: v.tipoPago, tipoPlan: v.tipoPlan })),
    equipos.map(e => fila(e, { linea: 'equipos', tipoPago: 'Venta de equipo', tipoPlan: e.tipoFire || e.sku })))
    .sort((a, b) => String(b.fecha || '').localeCompare(String(a.fecha || '')));
}

module.exports = { ingresosPorCliente, ventasDelCliente, calcularIngresosCliente };
