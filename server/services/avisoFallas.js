// Clientes a los que hay que escribirles por una o varias fallas, agrupados:
// quien tiene varias pantallas afectadas recibe un solo mensaje.
const { Op } = require('sequelize');
const { FallaCuenta, AvisoFalla } = require('../models');
const { nombreCompleto, pantallasEnUso } = require('./fallasCuenta');
const { contactosDe } = require('./avisoCredenciales');

// 'confirmar': la pregunta de si ya quedó o si nos conectamos para resolverlo
const ETAPAS = ['aviso', 'arreglada', 'confirmar'];
const CANALES = ['whatsapp', 'copiado'];
const claveDe = (p) => (p.customerId ? `c:${p.customerId}` : `p:${p.idPantalla}`);
const idCliente = (clave) => (clave.startsWith('c:') ? clave.slice(2) : null);

async function datosAvisoFallas(ids) {
  const fallas = await FallaCuenta.findAll({ where: { id: ids }, order: [['id', 'ASC']], raw: true });
  if (!fallas.length || fallas.length !== ids.length) return null;
  const avisos = await AvisoFalla.findAll({ where: { fallaId: ids }, raw: true });
  const yaAvisados = [...new Set(avisos.map(a => idCliente(a.clave)).filter(Boolean))];
  const pantallas = await pantallasEnUso({ [Op.or]: [{ cuentaId: fallas.map(f => f.cuentaId) }, { customerId: yaAvisados }] });

  const grupos = new Map();
  const agregar = (falla, p, nickname) => {
    const clave = claveDe(p);
    if (!grupos.has(clave)) grupos.set(clave, { clave, customerId: p.customerId || null, nombre: nombreCompleto(p), nicknames: [], fallas: [], tipos: [], desde: falla.fecha, reporto: false });
    const g = grupos.get(clave);
    if (nickname && !g.nicknames.includes(nickname)) g.nicknames.push(nickname);
    if (!g.fallas.includes(falla.id)) g.fallas.push(falla.id);
    if (!g.tipos.includes(falla.tipo)) g.tipos.push(falla.tipo);
    if (falla.idPantalla) g.reporto = true;
  };
  for (const f of fallas) {
    // Quien entró a la cuenta después de la falla no la sufrió
    const afectados = f.clientes ? JSON.parse(f.clientes) : null;
    const suyas = pantallas.filter(p => p.cuentaId === f.cuentaId && (f.idPantalla
      ? p.idPantalla === f.idPantalla && (p.customerId || null) === (f.customerId || null)
      : !afectados || !p.customerId || afectados.includes(p.customerId)));
    for (const p of suyas) agregar(f, p, p.nickname);
    // Al que se avisó y luego se pasó de cuenta también hay que contarle que ya
    // quedó, sin nombrar una pantalla que no falló
    const movidos = new Set(avisos.filter(a => a.fallaId === f.id).map(a => idCliente(a.clave)).filter(id => id && !suyas.some(p => p.customerId === id)));
    for (const p of pantallas) if (movidos.delete(p.customerId)) agregar(f, p, null);
  }

  const lista = [...grupos.values()];
  const contactos = await contactosDe(lista.map(g => g.customerId).filter(Boolean));
  const enviado = (g, etapa) => g.fallas.every(id => avisos.some(a => a.fallaId === id && a.clave === g.clave && a.etapa === etapa));
  return {
    etapa: fallas.every(f => f.solucionada) ? 'arreglada' : 'aviso',
    tipo: fallas[0].tipo, fecha: fallas[0].fecha, cuentas: [...new Set(fallas.map(f => f.cuentaId))],
    clientes: lista.map(g => ({ ...g, ...(contactos.get(g.customerId) || { telefono: null, pais: null }), avisado: enviado(g, 'aviso'), arreglada: enviado(g, 'arreglada'), preguntado: enviado(g, 'confirmar') }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
  };
}

module.exports = { ETAPAS, CANALES, datosAvisoFallas };
