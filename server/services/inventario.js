// Equipos comprados, con las mismas reglas de Inventario Equipos y su análisis
// (client: pages/admin/inventario/). Si cambia una regla allá, cambia aquí.
const { InventarioEquipo, VentaEquipo } = require('../models');
const { estadoEquipo, unificarNombres } = require('../utils/nombreEquipo');

const num = (v) => Number(v) || 0;
const txt = (v) => String(v ?? '').trim();

// Una venta asociada por serie manda sobre el estado escrito a mano
const situacionDe = (i) => (i.venta ? 'Vendido' : estadoEquipo(i.estado));

async function inventario() {
  const items = await InventarioEquipo.findAll({ include: [{ model: VentaEquipo, as: 'venta', attributes: ['idVM', 'fecha', 'precioVenta'], required: false }] });
  const referencia = unificarNombres(items.map((i) => i.descripcion), 'Sin referencia'), proveedor = unificarNombres(items.map((i) => i.proveedor), 'Sin proveedor');
  return items.map((i) => ({
    unidades: num(i.cantidad) || 1, situacion: situacionDe(i), referencia: referencia(i.descripcion), proveedor: proveedor(i.proveedor),
    fechaCompra: /^\d{4}-\d{2}/.test(txt(i.fechaCompra)) ? txt(i.fechaCompra).slice(0, 10) : null,
    costo: num(i.costoUniCOP), costoTotal: num(i.costoTotalCOP), precio: num(i.precioSugerido), ganancia: num(i.ganancia),
    precioVenta: i.venta && i.venta.precioVenta != null ? num(i.venta.precioVenta) : null,
  }));
}

module.exports = { inventario, situacionDe };
