// Los recordatorios de cada persona: solo los ve y los cambia quien los pidió.
const { RecordatorioPersonal } = require('../models');

const MAX_TEXTO = 200, MAX_PENDIENTES = 100;
const FECHA = /^\d{4}-\d{2}-\d{2}$/, HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
const fechaValida = (f) => typeof f === 'string' && FECHA.test(f) && !Number.isNaN(Date.parse(f)) && new Date(f).toISOString().slice(0, 10) === f;
const horaValida = (h) => h === null || (typeof h === 'string' && HORA.test(h));

const pendientes = (usuarioId) => RecordatorioPersonal.findAll({
  where: { usuarioId, hecho: null }, attributes: ['id', 'texto', 'fecha', 'hora', 'customerId'], raw: true,
}).then(l => l.sort((a, b) => `${a.fecha} ${a.hora || ''}`.localeCompare(`${b.fecha} ${b.hora || ''}`)));

async function crearRecordatorio({ texto, fecha, hora = null, customerId = null }, usuarioId) {
  if (!texto || texto.length > MAX_TEXTO || !fechaValida(fecha) || !horaValida(hora)) return { status: 400, error: 'El recordatorio no es válido.' };
  if (await RecordatorioPersonal.count({ where: { usuarioId, hecho: null } }) >= MAX_PENDIENTES) return { status: 400, error: `Ya tienes ${MAX_PENDIENTES} recordatorios pendientes. Cierra algunos primero.` };
  return { rec: await RecordatorioPersonal.create({ usuarioId, texto, fecha, hora, customerId }) };
}

// `hacer`: 'hecho' | 'borrar' | 'aplazar' (con la fecha y hora nuevas)
async function cambiarRecordatorio(id, usuarioId, { hacer, fecha, hora = null }) {
  const where = { id: Number(id) || 0, usuarioId, hecho: null };
  if (!await RecordatorioPersonal.count({ where })) return { status: 404, error: 'Ese recordatorio ya no está pendiente.' };
  if (hacer === 'hecho') await RecordatorioPersonal.update({ hecho: new Date() }, { where });
  else if (hacer === 'borrar') await RecordatorioPersonal.destroy({ where });
  else if (hacer === 'aplazar' && fechaValida(fecha) && horaValida(hora)) await RecordatorioPersonal.update({ fecha, hora }, { where });
  else return { status: 400, error: 'No entendí qué hacer con el recordatorio.' };
  return { ok: true };
}

module.exports = { MAX_TEXTO, cambiarRecordatorio, crearRecordatorio, pendientes };
