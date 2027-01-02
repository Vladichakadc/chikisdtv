// Las dos líneas del negocio: licencias (Pagos) y equipos (Venta de Equipos).
// Por defecto se suman las dos ("todas"); `linea` deja una sola. Lo que mide la
// suscripción (renovación, MRR, retención) sigue siendo solo de licencias: un
// equipo se compra una vez, no se renueva.
const { VentaEquipo } = require('../models');
const { enCache } = require('../utils/cacheDashboard');

const LINEAS = ['todas', 'licencias', 'equipos'];
const leerLinea = (v) => (LINEAS.includes(v) ? v : 'todas');
const conLinea = (linea, licencias, equipos) => (linea === 'licencias' ? licencias : linea === 'equipos' ? equipos : [...licencias, ...equipos]);

// Un equipo regalado ($0) no es un ingreso, igual que una cortesía de licencia
const esVentaEquipo = (e) => !!e.fecha && Number(e.precioVenta) > 0;
const unidadesDe = (e) => Number(e.itemQuantity) || 1;
const equiposVendidos = () => enCache('equipos-vendidos', async () => (await VentaEquipo.findAll({
  attributes: ['idVM', 'fecha', 'precioVenta', 'itemQuantity', 'tipoFire', 'tipoPantalla', 'medioPago', 'customerId', 'nickname', 'nombre', 'apellido'], raw: true,
})).filter(esVentaEquipo));

module.exports = { LINEAS, leerLinea, conLinea, equiposVendidos, esVentaEquipo, unidadesDe };
