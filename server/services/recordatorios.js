// Registro de un contacto con el cliente (recordatorio, cobro o comprobante).
// Lo usan el Planificador, Tareas de hoy y el asistente.
const { Planificador, Recordatorio } = require('../models');
const { calcDias, estadoFromDias } = require('../utils/planificadorAlerta');

const TIPOS_RECORDATORIO  = new Set(['renovacion', 'comprobante', 'cobro']);
const ETAPAS_COBRO = new Set(['antes', 'dia', 'despues']);
const CANALES_RECORDATORIO = new Set(['whatsapp', 'copiado', 'manual']);

// Devuelve { status, error } o { rec }
async function registrarRecordatorio(body, usuarioEmail) {
  const idPantalla = String(body?.idPantalla || '').trim();
  const tipo  = String(body?.tipo || '').trim();
  const canal = String(body?.canal || '').trim();
  if (!idPantalla) return { status: 400, error: 'idPantalla es obligatorio.' };
  if (!TIPOS_RECORDATORIO.has(tipo) || !CANALES_RECORDATORIO.has(canal)) return { status: 400, error: 'Tipo o canal de recordatorio no válido.' };
  const etapa = body?.etapa ? String(body.etapa).trim() : null;
  if (etapa && !ETAPAS_COBRO.has(etapa)) return { status: 400, error: 'Etapa de cobro no válida.' };
  const pantalla = await Planificador.findByPk(idPantalla, { raw: true });
  if (!pantalla) return { status: 404, error: 'Pantalla no encontrada' };

  const dias = calcDias(pantalla.duracionReal);
  const rec = await Recordatorio.create({
    idPantalla,
    nickname:        pantalla.nickname || null,
    customerId:      pantalla.customerId || null,
    tipo,
    canal,
    etapa:           tipo === 'renovacion' ? etapa : null,
    estadoAlEnviar:  estadoFromDias(dias) || null,
    diasAlEnviar:    dias,
    finPlanAlEnviar: pantalla.duracionReal || null,
    usuarioEmail:    usuarioEmail || null,
  });
  return { rec };
}

module.exports = { registrarRecordatorio };
