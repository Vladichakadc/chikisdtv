// Teléfonos traídos de los contactos del celular (Clientes → "Contactos del
// celular"). El navegador lee el archivo y solo envía los números que la
// persona marcó: aquí nunca llega la agenda.
const sequelize = require('../config/database');
const { Client, TablaCliente } = require('../models');

const MAX_CAMBIOS = 2000;
const txt = (v) => String(v ?? '').trim();
const digitos = (v) => txt(v).replace(/\D/g, '');

class ErrorContactos extends Error { constructor(m) { super(m); this.status = 400; } }

// customerId → teléfono de la cuenta (Client.phone), que manda sobre el móvil
// de la Tabla Clientes al armar los mensajes de WhatsApp.
async function telefonosCuenta() {
  const l = await Client.findAll({ attributes: ['customerId', 'phone'], raw: true });
  return Object.fromEntries(l.filter(c => txt(c.customerId) && txt(c.phone)).map(c => [txt(c.customerId), txt(c.phone)]));
}

// cambios: [{ customerId, antes: { movil, phone }, ahora: { movil, phone } }]
// Si alguien cambió el teléfono entre tanto, ese cliente no se toca.
async function guardarTelefonos({ cambios, deshacer = false }) {
  if (!Array.isArray(cambios) || !cambios.length) throw new ErrorContactos('Marca al menos un contacto.');
  if (cambios.length > MAX_CAMBIOS) throw new ErrorContactos(`Son demasiados cambios a la vez (máximo ${MAX_CAMBIOS}).`);
  const vistos = new Set();
  for (const c of cambios) {
    const id = txt(c?.customerId);
    if (!id || vistos.has(id)) throw new ErrorContactos('La lista trae un cliente repetido o sin ID.');
    vistos.add(id);
    for (const lado of [c.antes, c.ahora]) {
      if (!lado || [lado.movil, lado.phone].some(v => v != null && typeof v !== 'string')) throw new ErrorContactos('La lista de teléfonos no se pudo leer.');
    }
    const { movil, phone } = c.ahora;
    if (!deshacer && ([movil, phone].some(v => txt(v) && (txt(v).length > 40 || !/^\+[\d ]+$/.test(txt(v)))) || digitos(movil).length < 8 || digitos(movil).length > 15)) {
      throw new ErrorContactos('Hay un número sin indicativo de país o incompleto.');
    }
  }
  const hechos = [], omitidos = [];
  await sequelize.transaction(async (transaction) => {
    for (const c of cambios) {
      const customerId = txt(c.customerId);
      const ficha = await TablaCliente.findByPk(customerId, { transaction });
      const cuenta = await Client.findOne({ where: { customerId }, attributes: ['id', 'phone'], transaction });
      if (!ficha || txt(ficha.movil) !== txt(c.antes.movil) || txt(cuenta?.phone) !== txt(c.antes.phone)) { omitidos.push(customerId); continue; }
      await ficha.update({ movil: txt(c.ahora.movil) || null }, { transaction });
      if (cuenta && txt(c.ahora.phone) !== txt(cuenta.phone)) await cuenta.update({ phone: txt(c.ahora.phone) || null }, { transaction });
      hechos.push(customerId);
    }
  });
  return { hechos, omitidos };
}

module.exports = { telefonosCuenta, guardarTelefonos, ErrorContactos };
