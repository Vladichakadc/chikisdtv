// Filas del Planificador tal como las muestra su página, sin usuario ni clave:
//   · Fin de la cuenta → el de Cuentas Padre (el guardado en la fila es viejo);
//   · Plan             → el escrito o, si falta, el que dice su duración.
const { Planificador, CuentaPadre } = require('../models');

// Espejo de getPlanSortVal (client: planificador/rowHelpers.js)
const PLAN_POR_MESES = { 1: 'Plan Mensual', 7: 'Plan Semestral', 14: 'Plan Anual' };
const planDePantalla = (p) => String(p.tipoPlan || '').trim() || PLAN_POR_MESES[Math.floor(Number(p.duracionPlan))] || '';
// Una fila puede valer por varias pantallas; sin el dato, es una
const unidades = (p) => Number(p.pantallas) || 1;

async function filasPlanificador(attributes, opciones = {}) {
  const pedir = [...new Set([...attributes, 'cuentaId', 'finalizacion', 'tipoPlan', 'duracionPlan'])];
  const [filas, cuentas] = await Promise.all([
    Planificador.findAll({ ...opciones, attributes: pedir, raw: true }),
    CuentaPadre.findAll({ attributes: ['cuentaId', 'fechaFin'], raw: true }),
  ]);
  const fin = new Map(cuentas.map(c => [String(c.cuentaId).trim(), c.fechaFin ?? null]));
  return filas.map((p) => { const id = String(p.cuentaId || '').trim(); return { ...p, tipoPlan: planDePantalla(p), finalizacion: fin.has(id) ? fin.get(id) : p.finalizacion }; });
}

module.exports = { filasPlanificador, planDePantalla, unidades };
