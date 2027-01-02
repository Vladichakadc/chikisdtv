// Lo que muestra el widget de Chiki en el celular: de cada módulo, cuánto está
// bien y cuánto está pendiente.
// El widget no puede iniciar sesión, así que esta respuesta es PÚBLICA: solo
// lleva cantidades. Nunca agregues aquí un nombre, teléfono, cuenta, usuario,
// clave ni un valor en dinero.
// Cada cifra sale del mismo servicio que su página, para que coincidan.
const { FallaCuenta, TablaCliente } = require('../models');
const { enCache } = require('../utils/cacheDashboard');
const { todayStr } = require('../utils/dateUtils');
const { varianteDe } = require('../utils/planificadorAlerta');
const { bajasConVentas } = require('./analisisBajas');
const { calendario } = require('./calendario');
const { indicadoresOperacion } = require('./dashboardOperacion');
const { filasPlanificador, unidades } = require('./filasPlanificador');
const { recuperadosPorMes } = require('./planFinanciero');
const { servicioClientes } = require('./servicioClientes');

const dia = (v) => String(v || '').slice(0, 10);

async function leer() {
  const hoy = todayStr(), mes = hoy.slice(0, 7), esteMes = (f) => dia(f).startsWith(mes) && dia(f) <= hoy;
  const [pantallas, { clientes }, fichas, cal, operacion, fallas, bajas] = await Promise.all([
    filasPlanificador(['nombre', 'apellido', 'nickname', 'pantallas', 'duracionReal', 'cortesia', 'alertaReal']),
    servicioClientes(), TablaCliente.findAll({ attributes: ['customerId'], raw: true }),
    calendario(mes), enCache('operacion', indicadoresOperacion), FallaCuenta.findAll({ attributes: ['solucionada'], raw: true }), bajasConVentas(),
  ]);
  const sonPantallas = (...v) => pantallas.filter(p => v.includes(varianteDe(p))).reduce((s, p) => s + unidades(p), 0);
  const estados = fichas.map(f => clientes[String(f.customerId ?? '').trim()]?.estado), sonClientes = (...e) => estados.filter(x => e.includes(x)).length;
  return {
    fecha: hoy,
    planificador: { bien: sonPantallas('vigente', 'cortesia'), pendiente: sonPantallas('alerta', 'vencido') }, // pantallas
    clientes: { bien: sonClientes('activo'), pendiente: sonClientes('por_vencer', 'vencido') },
    pagos: { bien: cal.dias.reduce((s, d) => s + d.pagos.length, 0), pendiente: operacion.deuda.clientes }, // pagos del mes · clientes que deben
    fallas: { bien: fallas.filter(f => esteMes(f.solucionada)).length, pendiente: fallas.filter(f => !f.solucionada).length }, // arregladas en el mes · abiertas
    bajas: { bien: recuperadosPorMes(bajas)[mes] || 0, pendiente: bajas.filter(b => b.categoria !== 'cambio_cuenta' && esteMes(b.fechaBaja) && !b.fechaRegreso).length }, // volvieron en el mes · se fueron en el mes y no han vuelto
  };
}
const cifrasWidget = () => enCache('cifras-widget', leer);

module.exports = { cifrasWidget };
