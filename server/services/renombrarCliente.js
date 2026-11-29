// Renombrar un cliente en todo el sistema.
//
// El nombre y apellido viven copiados en varias tablas (vienen del Excel
// original): Tabla Clientes, Pagos (ventas), Venta de equipos, Bajas y
// Planificador. Este servicio los cambia todos a la vez, dentro de una sola
// transacción, usando el customerId como llave. Los cambios en el Planificador
// quedan en su historial (se pueden deshacer desde allí).
const sequelize = require('../config/database');
const { TablaCliente, Venta, VentaEquipo, Baja, Planificador } = require('../models');
const { registrarCambio } = require('./historialPlanificador');
const crypto = require('crypto');

class ErrorRenombrar extends Error {
  constructor(mensaje, status = 400) { super(mensaje); this.status = status; }
}

const TABLAS = [
  ['tablaClientes', TablaCliente, 'Clientes'],
  ['pagos', Venta, 'Pagos'],
  ['ventasEquipos', VentaEquipo, 'Venta de equipos'],
  ['bajas', Baja, 'Bajas'],
  ['planificador', Planificador, 'Planificador'],
];

const limpiar = (v) => String(v ?? '').replace(/\s+/g, ' ').trim();

function validar(customerId, nombre, apellido) {
  const id = limpiar(customerId);
  const n = limpiar(nombre);
  const a = limpiar(apellido);
  if (!id) throw new ErrorRenombrar('Falta el ID del cliente.');
  if (!n) throw new ErrorRenombrar('El nombre no puede quedar vacío.');
  if (n.length > 80 || a.length > 80) throw new ErrorRenombrar('Nombre y apellido: máximo 80 caracteres cada uno.');
  return { id, n, a };
}

// Cuántos registros tocaría el cambio, por módulo (para mostrarlo antes de guardar)
async function impactoRenombrar(customerId) {
  const id = limpiar(customerId);
  if (!id) throw new ErrorRenombrar('Falta el ID del cliente.');
  const out = { customerId: id, total: 0, modulos: [] };
  for (const [clave, Modelo, etiqueta] of TABLAS) {
    const n = await Modelo.count({ where: { customerId: id } });
    out.modulos.push({ clave, etiqueta, registros: n });
    out.total += n;
  }
  const cliente = await TablaCliente.findByPk(id);
  const venta = cliente ? null : await Venta.findOne({ where: { customerId: id }, order: [['fecha', 'DESC']] });
  const fuente = cliente || venta;
  out.nombre = fuente?.nombre || '';
  out.apellido = fuente?.apellido || '';
  return out;
}

async function renombrarCliente({ customerId, nombre, apellido, usuarioEmail = null }) {
  const { id, n, a } = validar(customerId, nombre, apellido);
  const apellidoFinal = a || null;
  const lote = crypto.randomUUID();
  const actualizados = {};

  await sequelize.transaction(async (transaction) => {
    const total = await Venta.count({ where: { customerId: id }, transaction })
      + await TablaCliente.count({ where: { customerId: id }, transaction })
      + await Planificador.count({ where: { customerId: id }, transaction });
    if (!total) throw new ErrorRenombrar(`No hay registros del cliente ${id}.`, 404);

    const [nTabla] = await TablaCliente.update(
      { nombre: n, apellido: apellidoFinal, concatenar: `${n}${a}` },
      { where: { customerId: id }, transaction });
    actualizados.tablaClientes = nTabla;

    for (const [clave, Modelo] of [['pagos', Venta], ['ventasEquipos', VentaEquipo], ['bajas', Baja]]) {
      const [cnt] = await Modelo.update({ nombre: n, apellido: apellidoFinal }, { where: { customerId: id }, transaction });
      actualizados[clave] = cnt;
    }

    // Planificador: fila por fila para dejar rastro en el historial
    const pantallas = await Planificador.findAll({ where: { customerId: id }, transaction });
    let nPlan = 0;
    for (const p of pantallas) {
      if (p.nombre === n && (p.apellido || null) === apellidoFinal) continue;
      const antes = p.toJSON();
      await p.update({ nombre: n, apellido: apellidoFinal }, { transaction });
      await registrarCambio({ accion: 'editar', idPantalla: p.idPantalla, antes, despues: p, lote, usuarioEmail, transaction });
      nPlan++;
    }
    actualizados.planificador = nPlan;
  });

  const total = Object.values(actualizados).reduce((s, x) => s + x, 0);
  return { customerId: id, nombre: n, apellido: apellidoFinal || '', actualizados, total };
}

module.exports = { renombrarCliente, impactoRenombrar, ErrorRenombrar };
