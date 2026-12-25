// "Debe desde": fecha en que una pantalla empezó a deber.
const { Planificador, PlanificadorCambio } = require('../models');
const { todayStr } = require('../utils/dateUtils');

// Fecha que corresponde guardar en una edición. `undefined` = no tocarla.
//  · deja de deber            → se borra
//  · empieza a deber          → la indicada o, si no viene, hoy
//  · ya debía                 → solo cambia si se indica una
function debeDesdeAlEditar({ debiaAntes, debe, enviada }) {
  if (debe === false) return null;
  const fecha = enviada === undefined ? undefined : (String(enviada || '').trim() || null);
  if (debe === true && !debiaAntes) return fecha || todayStr();
  return debiaAntes ? fecha : undefined;
}

const parse = (s) => { try { return s ? JSON.parse(s) : null; } catch { return null; } };

// Una sola vez, al crear la columna: recupera la fecha del historial de cambios.
// Las deudas anteriores al historial quedan sin fecha (no se inventa).
async function recuperarFechasDeuda() {
  const filas = await Planificador.findAll({ where: { debe: true, debeDesde: null }, attributes: ['idPantalla'] });
  if (!filas.length) return { recuperadas: 0, sinFecha: 0 };
  const cambios = await PlanificadorCambio.findAll({ order: [['id', 'ASC']] });
  const inicio = new Map(); // idPantalla → fecha en que empezó la deuda vigente
  for (const c of cambios) {
    const antes = parse(c.antes), despues = parse(c.despues);
    const id = despues?.idPantalla || c.idPantalla;
    const previo = antes?.idPantalla || c.idPantalla;
    if (previo !== id && inicio.has(previo)) { inicio.set(id, inicio.get(previo)); inicio.delete(previo); }
    if (!despues?.debe) inicio.delete(id);
    // Deshacer un pago devuelve una deuda vieja: su fecha real no se conoce
    else if (!antes?.debe && c.accion === 'editar') inicio.set(id, new Date(c.createdAt).toLocaleDateString('en-CA'));
  }
  let recuperadas = 0;
  for (const f of filas) {
    if (!inicio.has(f.idPantalla)) continue;
    await Planificador.update({ debeDesde: inicio.get(f.idPantalla) }, { where: { idPantalla: f.idPantalla } });
    recuperadas += 1;
  }
  return { recuperadas, sinFecha: filas.length - recuperadas };
}

module.exports = { debeDesdeAlEditar, recuperarFechasDeuda };
