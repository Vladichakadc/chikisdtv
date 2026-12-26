// POST /excel/:modulo — arma el Excel de una página con las filas que el admin
// tiene en pantalla ({ hojas: [filas, …], total }): mismo filtro y mismo orden.
// Se registra antes de invalidar la caché (index.js): no cambia ningún dato.
const express = require('express');
const router = express.Router();
const asyncHandler = require('../../middleware/asyncHandler');
const { crearExcel, enviarExcel, fechaCorta } = require('../../utils/excelCorporativo');
const { todayStr } = require('../../utils/dateUtils');

const MAX_FILAS = 20000;

const col = (clave, titulo, ancho, tipo, extra) => ({ titulo, ancho, tipo, valor: r => r[clave], ...extra });
const suma = { total: 'suma' };
const siNo = (clave, titulo, si, no) => col(clave, titulo, 11, 'centro', {
  estado: r => ({ SI: si, NO: no })[String(r[clave] || '').trim().toUpperCase()],
});
const SERVICIO = { activo: ['Activo', 'bien'], por_vencer: ['Por vencer', 'alerta'], vencido: ['Vencido', 'mal'], sin_servicio: ['Sin servicio', 'neutro'] };
const inventarioEstado = (v) => (/bodega/i.test(v) ? 'alerta' : /vendid/i.test(v) ? 'bien' : v ? 'neutro' : null);
const FRECUENCIA = { 0: 'Una sola vez', 1: 'Cada mes', 12: 'Cada año' };
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const mesLargo = (ym) => { const [a, m] = String(ym || '').split('-'); return MESES[m - 1] ? `${MESES[m - 1]} ${a}` : ''; };

const PERSONA = [col('nombre', 'Nombre', 20), col('apellido', 'Apellido', 22)];
const PERIODO = [col('anio', 'Año', 9, 'centro'), col('mes', 'Mes', 13, 'centro')];

const MODULOS = {
  clientes: { archivo: 'Clientes', hojas: [{ nombre: 'Clientes', columnas: [
    col('customerId', 'ID', 10), ...PERSONA,
    { titulo: 'Servicio', ancho: 14, tipo: 'centro', valor: r => SERVICIO[r.estadoServicio]?.[0], estado: r => SERVICIO[r.estadoServicio]?.[1] },
    col('pantallas', 'Pantallas', 12, 'entero', suma), col('proximoVence', 'Vence', 13, 'fecha'), col('ultimoPago', 'Último pago', 14, 'fecha'),
    col('recaudo12m', 'Pagado 12 meses', 18, 'cop', suma), col('totalPagado', 'Total pagado', 16, 'cop', suma),
    col('tipoCliente', 'Tipo', 14, 'centro'), col('pais', 'País', 16), col('ciudad', 'Ciudad', 18), col('movil', 'Móvil', 18), col('genero', 'Género', 10, 'centro'),
    col('canalLlegada', 'Cómo llegó', 17), col('referido', 'ID referido', 13), col('referidoNombre', 'Referido por', 26),
  ] }] },

  pagos: { archivo: 'Pagos', hojas: [{ nombre: 'Pagos', columnas: [
    col('idVM', 'ID Venta', 12), col('customerId', 'ID Cliente', 12), ...PERSONA,
    col('fecha', 'Fecha pago', 14, 'fecha'), ...PERIODO,
    col('precioVenta', 'Precio', 15, 'cop', suma), col('medioPago', 'Medio de pago', 17), col('tipoPago', 'Tipo de pago', 22), col('tipoPlan', 'Plan', 26),
    col('estado', 'Estado', 13, 'centro'), siNo('cortesia', 'Cortesía', 'marca'),
    col('pantallas', 'Pantallas', 12, 'entero', suma), col('itemQuantity', 'Cantidad', 11, 'entero', suma),
    col('sku', 'SKU', 18), col('tipoFire', 'Tipo Fire', 16), col('idPantalla', 'Pantalla', 12), col('nickname', 'Nickname', 18),
    col('cuentaId', 'ID Cuenta', 12), col('cuenta', 'Cuenta', 20), col('fechaAlta', 'Fecha alta', 13, 'fecha'),
    col('tipoPantalla', 'Tipo pantalla', 16), col('cuentaDedicada', 'Cuenta dedicada', 17, 'centro'),
  ] }] },

  bajas: { archivo: 'Bajas', hojas: [{ nombre: 'Bajas', columnas: [
    col('idBaja', 'ID Baja', 12), col('customerId', 'ID Cliente', 12), ...PERSONA, col('nickname', 'Nickname', 18),
    col('fechaBaja', 'Fecha baja', 13, 'fecha'), col('fecha', 'Inicio del último plan', 23, 'fecha'), ...PERIODO,
    col('motivo', 'Motivo', 36), col('observaciones', 'Observaciones', 36),
    col('estado', 'Estado', 12, 'centro'), siNo('devolucion', 'Devolución', 'alerta'), siNo('cortesia', 'Cortesía', 'marca'),
    col('pantallas', 'Pantallas', 12, 'entero', suma), col('itemQuantity', 'Cantidad', 11, 'entero', suma),
    col('tipoPlan', 'Plan', 26), col('sku', 'SKU', 18), col('tipoFire', 'Tipo Fire', 16),
    col('tipoPantalla', 'Tipo pantalla', 16), col('cuentaDedicada', 'Cuenta dedicada', 17, 'centro'),
  ] }] },

  inventario: { archivo: 'Inventario', titulo: 'Inventario de equipos', hojas: [{ nombre: 'Inventario', columnas: [
    col('idInventario', 'ID', 10), col('fechaCompra', 'Fecha compra', 15, 'fecha'), col('descripcion', 'Referencia', 34), col('proveedor', 'Proveedor', 18), col('serie', 'Serie', 24),
    { titulo: 'Estado', ancho: 14, tipo: 'centro', valor: r => r.estado, estado: r => inventarioEstado(r.estado) },
    col('cantidad', 'Cantidad', 11, 'entero', suma),
    col('costoUnitarioUSD', 'Costo USD', 13, 'usd'), col('envioUSD', 'Envío USD', 13, 'usd'), col('impuestosUSD', 'Impuestos USD', 16, 'usd'), col('totalUSD', 'Total USD', 14, 'usd', suma),
    col('trm', 'TRM', 13, 'tasa'), col('transporteCOP', 'Transporte COP', 17, 'cop'),
    col('costoUniCOP', 'Costo unitario COP', 20, 'cop'), col('costoTotalCOP', 'Costo total COP', 18, 'cop', suma),
    col('utilidadPct', 'Utilidad', 11, 'pct'), col('precioSugerido', 'Precio sugerido', 17, 'cop'), col('ganancia', 'Ganancia', 15, 'cop', suma),
    { titulo: 'ID Venta', ancho: 12, valor: r => r.venta?.idVM }, { titulo: 'Fecha venta', ancho: 14, tipo: 'fecha', valor: r => r.venta?.fecha },
    { titulo: 'Vendido en', ancho: 15, tipo: 'cop', total: 'suma', valor: r => r.venta?.precioVenta },
  ] }] },

  'ventas-dispositivos': { archivo: 'VentaEquipos', titulo: 'Venta de equipos', hojas: [{ nombre: 'Venta de equipos', columnas: [
    col('idVM', 'ID Venta', 12), col('customerId', 'ID Cliente', 12), ...PERSONA, col('fecha', 'Fecha', 13, 'fecha'),
    col('tipoFire', 'Dispositivo', 24), col('sku', 'SKU', 18), col('serial', 'Serial', 24), col('idPantalla', 'Pantalla', 12), col('nickname', 'Nickname', 18),
    col('estado', 'Estado', 13, 'centro'), siNo('garantia', 'Garantía', 'bien'),
    col('precioVenta', 'Precio', 15, 'cop', suma), col('costo', 'Costo', 15, 'cop', suma),
    // Sin costo registrado no hay ganancia que mostrar
    { titulo: 'Ganancia', ancho: 15, tipo: 'cop', total: 'suma', valor: r => (r.costo > 0 ? (Number(r.precioVenta) || 0) - r.costo : null), estado: r => (r.costo > 0 && r.precioVenta < r.costo ? 'mal' : null) },
    { titulo: 'Debe', ancho: 14, tipo: 'cop', total: 'suma', valor: r => (r.debe === 'SI' && r.saldoDebe > 0 ? r.saldoDebe : null), estado: r => (r.debe === 'SI' && r.saldoDebe > 0 ? 'mal' : null) },
    col('medioPago', 'Medio de pago', 17),
  ] }] },

  'costo-pantalla': { archivo: 'CostoPantalla', titulo: 'Costo Pantalla', hojas: [{ nombre: 'Costo Pantalla', columnas: [
    col('idRec', 'ID Recarga', 13), col('accion', 'Acción', 22), col('fecha', 'Fecha', 13, 'fecha'), ...PERIODO,
    col('creditos', 'Créditos', 12, 'entero', suma), col('itemQuantity', 'Cantidad', 11, 'entero', suma),
    col('costoCOP', 'Costo COP', 16, 'cop', suma), col('impuesto4x100COP', 'Impuesto 4x1000', 18, 'cop', suma), col('costoUSD', 'Costo USD', 14, 'usd', suma), col('trm', 'TRM', 13, 'tasa'),
    col('costoUnitarioCuentaUSD', 'Por cuenta USD', 17, 'usd'), col('costoUnitarioCuentaCOP', 'Por cuenta COP', 17, 'cop'),
    col('costoPantallaUSD', 'Por pantalla USD', 18, 'usd'), col('costoPantallaCOP', 'Por pantalla COP', 18, 'cop'), col('medioPago', 'Medio de pago', 17),
  ] }] },

  fallas: { archivo: 'Fallas', titulo: 'Fallas y soporte', hojas: [{ nombre: 'Fallas', columnas: [
    col('fecha', 'Fecha', 13, 'fecha'), { titulo: 'Cliente', ancho: 28, valor: r => r.cliente || 'Toda la cuenta' },
    col('cuentaId', 'Cuenta', 12), col('idPantalla', 'Pantalla', 12), col('tipo', 'Qué pasó', 20), col('detalle', 'Detalle', 36),
    { titulo: 'Estado', ancho: 15, tipo: 'centro', valor: r => (r.solucionada ? 'Arreglada' : 'Sin arreglar'), estado: r => (r.solucionada ? 'bien' : 'mal') },
    col('solucionada', 'Arreglada el', 15, 'fecha'), col('causa', 'Causa', 26), col('solucion', 'Qué se hizo', 36),
    col('pantallas', 'Pantallas', 12, 'entero', suma),
  ] }] },

  gastos: { archivo: 'Gastos', hojas: [
    { nombre: 'Gastos', columnas: [
      col('nombre', 'Gasto', 32), col('categoria', 'Categoría', 20), col('monto', 'Valor de cada pago', 20, 'cop'),
      { titulo: 'Se paga', ancho: 17, valor: r => FRECUENCIA[r.cadaMeses] || `Cada ${r.cadaMeses} meses` },
      { titulo: 'Día de pago', ancho: 14, tipo: 'entero', valor: r => (r.cadaMeses ? r.dia : null) },
      { titulo: 'Desde', ancho: 18, valor: r => mesLargo(r.desde) }, { titulo: 'Hasta', ancho: 18, valor: r => mesLargo(r.hasta) },
    ] },
    { nombre: 'Resultado por mes', columnas: [
      { titulo: 'Mes', ancho: 28, valor: r => mesLargo(r.mes) + (r.parcial ? ' (en curso)' : '') },
      col('ingresos', 'Ingresos', 18, 'cop', suma), col('costos', 'Recargas y equipos', 20, 'cop', suma), col('gastos', 'Gastos', 18, 'cop', suma),
      col('real', 'Te queda', 18, 'cop', { total: 'suma', estado: r => (r.real < 0 ? 'mal' : 'bien') }),
    ] },
  ] },
};

router.post('/excel/:modulo', asyncHandler(async (req, res) => {
  const modulo = Object.hasOwn(MODULOS, req.params.modulo) ? MODULOS[req.params.modulo] : null;
  if (!modulo) return res.status(404).json({ error: 'Ese módulo no tiene Excel.' });
  const { hojas, total } = req.body || {};
  const valido = Array.isArray(hojas) && hojas.length === modulo.hojas.length
    && hojas.every(h => Array.isArray(h) && h.length <= MAX_FILAS && h.every(f => f && typeof f === 'object'));
  if (!valido) return res.status(400).json({ error: 'No llegaron los datos para armar el Excel.' });

  const hoy = todayStr();
  let libro;
  modulo.hojas.forEach((h, i) => {
    const filas = hojas[i];
    const n = filas.length.toLocaleString('es-CO');
    libro = crearExcel({
      libro, hoja: h.nombre, titulo: modulo.titulo && i === 0 ? modulo.titulo : h.nombre, columnas: h.columnas, filas,
      subtitulo: `Generado ${fechaCorta(hoy)} · ${Number(total) > filas.length && i === 0 ? `${n} de ${Number(total).toLocaleString('es-CO')} registros (con filtros)` : `${n} ${filas.length === 1 ? 'registro' : 'registros'}`}`,
    });
  });
  await enviarExcel(res, libro, `${modulo.archivo}_${hoy}`);
}));

module.exports = router;
