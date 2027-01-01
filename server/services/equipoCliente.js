// En qué equipo ve el servicio cada cliente: el de su último pago que lo anota o,
// si ninguno lo dice, el último equipo que compró. Agrupado por marca (equipoDe).
const { Venta, VentaEquipo } = require('../models');
const { equipoDe } = require('./factoresBaja');
const { enCache } = require('../utils/cacheDashboard');

const txt = (v) => String(v ?? '').trim();

function elegirEquipos({ ventas = [], compras = [] }) {
  const ultimo = (l) => {
    const m = new Map();
    for (const x of l) {
      const id = txt(x.customerId), equipo = equipoDe(x.tipoFire), fecha = txt(x.fecha).slice(0, 10), ya = m.get(id);
      if (id && equipo && (!ya || fecha >= ya.fecha)) m.set(id, { equipo, fecha });
    }
    return m;
  };
  const comprado = ultimo(compras), usado = ultimo(ventas);
  return new Map([...comprado, ...usado].map(([id, x]) => [id, x.equipo]));
}

const equiposPorCliente = () => enCache('equipo-cliente', async () => {
  const attributes = ['customerId', 'fecha', 'tipoFire'];
  const [ventas, compras] = await Promise.all([Venta.findAll({ attributes, raw: true }), VentaEquipo.findAll({ attributes, raw: true })]);
  return elegirEquipos({ ventas, compras });
});

module.exports = { equiposPorCliente, elegirEquipos };
