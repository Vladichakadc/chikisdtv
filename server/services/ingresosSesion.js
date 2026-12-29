// Registro de ingresos a la aplicación (models/IngresoSesion.js). Guardarlo nunca
// frena ni daña el inicio de sesión: si falla, solo avisa en el registro del servidor.
const { Op } = require('sequelize');
const { Client, IngresoSesion } = require('../models');

const DIAS = 180; // lo más viejo se borra solo
const DIA_MS = 86400000;
const FALLIDOS = ['clave', 'desconocida', 'sin_permiso', 'inactiva', 'bloqueado'];
const MUCHOS = 5; // en 24 horas: más de lo que se equivoca alguien del equipo

// "iPhone, Chrome". No se guarda la identificación completa del navegador.
function equipoDe(ua) {
  const t = String(ua || ''), es = (l) => l.find(([re]) => re.test(t))?.[1];
  const equipo = es([[/iPhone/, 'iPhone'], [/iPad/, 'iPad'], [/Android/, 'Android'], [/Windows/, 'Windows'], [/Macintosh/, 'Mac'], [/CrOS/, 'Chromebook'], [/Linux/, 'Linux']]);
  const navegador = es([[/Edg|EdgiOS/, 'Edge'], [/OPR|OPiOS/, 'Opera'], [/SamsungBrowser/, 'Samsung Internet'], [/FxiOS|Firefox/, 'Firefox'], [/GSA\//, 'app de Google'], [/CriOS|Chrome/, 'Chrome'], [/Safari/, 'Safari']]);
  return [equipo, navegador].filter(Boolean).join(', ') || 'Equipo sin identificar';
}

async function registrarIngreso(req, { cliente, accion = 'entrar', resultado }) {
  try {
    await IngresoSesion.create({ usuarioId: cliente?.id ?? null, email: cliente?.email ?? null, accion, resultado, equipo: equipoDe(req.headers['user-agent']), ip: req.ip || null });
    await IngresoSesion.destroy({ where: { createdAt: { [Op.lt]: new Date(Date.now() - DIAS * DIA_MS) } } });
  } catch (e) {
    console.warn('[INGRESOS] No se pudo registrar:', e.message);
  }
}

// Al pasarse del límite de intentos se anota una vez, no en cada intento
async function registrarBloqueo(req, accion) {
  if (req.rateLimit?.used !== (req.rateLimit?.limit ?? 0) + 1) return;
  const email = String(req.body?.email ?? '').trim();
  const cliente = email ? await Client.findOne({ where: { email }, attributes: ['id', 'email'] }).catch(() => null) : null;
  await registrarIngreso(req, { cliente, accion, resultado: 'bloqueado' });
}

const listarIngresos = (limite = 50) => IngresoSesion.findAll({ attributes: ['id', 'email', 'accion', 'resultado', 'equipo', 'ip', 'createdAt'], order: [['id', 'DESC']], limit: limite, raw: true });
const fallidosDelDia = () => IngresoSesion.count({ where: { resultado: FALLIDOS, createdAt: { [Op.gte]: new Date(Date.now() - DIA_MS) } } });

module.exports = { FALLIDOS, MUCHOS, equipoDe, fallidosDelDia, listarIngresos, registrarBloqueo, registrarIngreso };
