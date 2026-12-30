// Lo que encuentra el buscador rápido: clientes y cuentas padre, con lo justo
// para reconocerlos. Se envía completo una vez y se busca en el navegador: es
// inmediato y lo que se escribe no viaja. Nunca lleva usuarios ni contraseñas.
const { TablaCliente, CuentaPadre } = require('../models');
const { esLibre } = require('./servicioClientes');
const { filasPlanificador, unidades } = require('./filasPlanificador');
const { calcDias } = require('../utils/planificadorAlerta');

const txt = (v) => String(v ?? '').trim();
const nombre = (x) => [x.nombre, x.apellido].map(txt).filter(Boolean).join(' ');

async function indiceBuscador() {
  const [tabla, padres, filas] = await Promise.all([
    TablaCliente.findAll({ attributes: ['customerId', 'nombre', 'apellido', 'movil'], raw: true }),
    CuentaPadre.findAll({ attributes: ['cuentaId', 'fechaFin'], raw: true }),
    filasPlanificador(['idPantalla', 'cuentaId', 'customerId', 'nombre', 'apellido', 'nickname', 'pantallas', 'duracionReal']),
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
  return { clientes: [...clientes.values()].filter(c => c.nombre || c.nicks.length), cuentas: [...cuentas.values()] };
}

module.exports = { indiceBuscador };
