// Lo que encuentra el buscador rápido: clientes (también los que se fueron),
// cuentas padre y equipos por su serial, con lo justo
// para reconocerlos. Se envía completo una vez y se busca en el navegador: es
// inmediato y lo que se escribe no viaja. Nunca lleva usuarios ni contraseñas.
const { TablaCliente, CuentaPadre, Baja, VentaEquipo, InventarioEquipo } = require('../models');
const { esLibre } = require('./servicioClientes');
const { filasPlanificador, unidades } = require('./filasPlanificador');
const { situacionDe } = require('./inventario');
const { categoriaMotivo } = require('../utils/motivosBaja');
const { calcDias } = require('../utils/planificadorAlerta');

const txt = (v) => String(v ?? '').trim();
const nombre = (x) => [x.nombre, x.apellido].map(txt).filter(Boolean).join(' ');

// Un equipo por serial: si se vendió, manda la venta; si no, lo que diga el inventario
const serialDe = (v) => txt(v).toUpperCase().replace(/[^A-Z0-9]/g, '');
function equiposPorSerial(ventas, inventario) {
  const m = new Map();
  for (const i of inventario) if (serialDe(i.serie)) m.set(serialDe(i.serie), { serial: txt(i.serie), equipo: txt(i.descripcion), estado: situacionDe(i) });
  for (const v of [...ventas].sort((a, b) => (txt(a.fecha) < txt(b.fecha) ? -1 : 1))) {
    const s = serialDe(v.serial), fecha = txt(v.fecha).slice(0, 10) || null;
    if (!s) continue;
    // La garantía dura un año desde la venta (utils/garantia.js)
    const garantia = fecha && `${Number(fecha.slice(0, 4)) + 1}${fecha.slice(4)}`;
    m.set(s, { serial: txt(v.serial), equipo: txt(v.tipoFire) || m.get(s)?.equipo || txt(v.sku), estado: 'Vendido', customerId: txt(v.customerId) || null, cliente: nombre(v) || null, fecha, garantia });
  }
  return [...m.values()];
}

async function indiceBuscador() {
  const [tabla, padres, filas, bajas, ventas, unidadesInv] = await Promise.all([
    TablaCliente.findAll({ attributes: ['customerId', 'nombre', 'apellido', 'movil'], raw: true }),
    CuentaPadre.findAll({ attributes: ['cuentaId', 'fechaFin'], raw: true }),
    filasPlanificador(['idPantalla', 'cuentaId', 'customerId', 'nombre', 'apellido', 'nickname', 'pantallas', 'duracionReal']),
    Baja.findAll({ attributes: ['customerId', 'nombre', 'apellido', 'nickname', 'fechaBaja', 'motivo'], raw: true }),
    VentaEquipo.findAll({ attributes: ['idVM', 'customerId', 'nombre', 'apellido', 'tipoFire', 'sku', 'serial', 'fecha'], raw: true }),
    InventarioEquipo.findAll({ attributes: ['descripcion', 'serie', 'estado'], raw: true }),
  ]);
  const clientes = new Map(), cuentas = new Map();
  const cliente = (id, base) => {
    if (!clientes.has(id)) clientes.set(id, { id, nombre: nombre(base), telefono: txt(base.movil).replace(/\D/g, ''), nicks: [], pantallas: [], dias: null });
    return clientes.get(id);
  };
  const cuenta = (id, fin) => {
    if (!cuentas.has(id)) cuentas.set(id, { id, dias: fin ? calcDias(fin) : null, ocupadas: 0, libres: 0 });
    return cuentas.get(id);
  };
  for (const c of tabla) if (txt(c.customerId)) cliente(txt(c.customerId), c);
  for (const c of padres) if (txt(c.cuentaId)) cuenta(txt(c.cuentaId), c.fechaFin);
  for (const p of filas) {
    const libre = esLibre(p.nickname), id = txt(p.customerId), de = txt(p.cuentaId);
    if (de) cuenta(de, p.finalizacion)[libre ? 'libres' : 'ocupadas'] += unidades(p);
    if (libre) continue;
    // Sin ID no hay ficha: se encuentra igual y abre su pantalla
    const c = cliente(id || `pantalla:${txt(p.idPantalla)}`, p);
    if (!id) c.sinFicha = true;
    c.nombre ||= nombre(p);
    // Por el nickname, y por el nombre del Planificador si está escrito distinto
    for (const otro of [txt(p.nickname), nombre(p)]) if (otro && otro !== c.nombre && !c.nicks.includes(otro)) c.nicks.push(otro);
    c.pantallas.push(txt(p.idPantalla));
    const dias = p.duracionReal ? calcDias(p.duracionReal) : null;
    if (dias != null && (c.dias == null || dias < c.dias)) c.dias = dias; // la que vence primero
  }
  // Se fue: su última baja, si hoy no tiene pantallas. Cambiar de cuenta no es irse
  for (const b of bajas) {
    const id = txt(b.customerId), motivo = categoriaMotivo(b.motivo), fecha = txt(b.fechaBaja).slice(0, 10);
    if (!id || motivo?.clave === 'cambio_cuenta') continue;
    const c = cliente(id, b);
    c.nombre ||= nombre(b);
    if (txt(b.nickname) && !c.nicks.includes(txt(b.nickname))) c.nicks.push(txt(b.nickname));
    if (!c.pantallas.length && fecha && fecha > (c.baja?.fecha || '')) c.baja = { fecha, motivo: motivo?.nombre || null };
  }
  return { clientes: [...clientes.values()].filter(c => c.nombre || c.nicks.length), cuentas: [...cuentas.values()], equipos: equiposPorSerial(ventas, unidadesInv) };
}

module.exports = { indiceBuscador };
