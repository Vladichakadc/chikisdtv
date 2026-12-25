// Historial de fallas por cuenta padre: cuáles dan más problemas.
const { FallaCuenta, CuentaPadre, Planificador } = require('../models');
const { todayStr } = require('../utils/dateUtils');

const TIPOS_FALLA = ['Sin señal', 'Se congela', 'Faltan canales', 'Clave o acceso', 'Cuenta bloqueada', 'Otra'];
const VENTANA = 90;       // días que mide la lista
const MUCHAS = 3;         // desde cuántas fallas en la ventana conviene cambiarla

const dias = (a, b) => Math.round((new Date(`${b}T00:00:00`) - new Date(`${a}T00:00:00`)) / 86400000);
const enUso = (p) => !!p.nickname && !/libre/i.test(p.nickname);

function pantallasPorCuenta(pantallas) {
  const m = new Map();
  for (const p of pantallas) if (p.cuentaId && enUso(p)) m.set(p.cuentaId, (m.get(p.cuentaId) || 0) + (Number(p.pantallas) || 1));
  return m;
}

function resumenPorCuenta(fallas, enUsoHoy, hoy) {
  const cuentas = new Map();
  for (const f of fallas) cuentas.set(f.cuentaId, [...(cuentas.get(f.cuentaId) || []), f]);
  return [...cuentas].map(([cuentaId, l]) => {
    const recientes = l.filter(f => dias(f.fecha, hoy) < VENTANA);
    const resueltas = l.filter(f => f.solucionada);
    const tipos = new Map();
    for (const f of l) tipos.set(f.tipo, (tipos.get(f.tipo) || 0) + 1);
    return {
      cuentaId, total: l.length, recientes: recientes.length,
      abiertas: l.filter(f => !f.solucionada).length,
      diasEnResolver: resueltas.length ? Math.round((resueltas.reduce((s, f) => s + dias(f.fecha, f.solucionada), 0) / resueltas.length) * 10) / 10 : null,
      ultima: l.map(f => f.fecha).sort().at(-1),
      tipoFrecuente: [...tipos].sort((a, b) => b[1] - a[1])[0][0],
      pantallas: enUsoHoy.get(cuentaId) || 0,
      problematica: recientes.length >= MUCHAS,
    };
  }).sort((a, b) => b.recientes - a.recientes || b.abiertas - a.abiertas || b.total - a.total || a.cuentaId.localeCompare(b.cuentaId, 'es', { numeric: true }));
}

async function fallasCuenta() {
  const hoy = todayStr();
  // Solo el ID de la cuenta: aquí nunca viajan usuario ni contraseña
  const [fallas, cuentas, pantallas] = await Promise.all([
    FallaCuenta.findAll({ order: [['fecha', 'DESC'], ['id', 'DESC']], raw: true }),
    CuentaPadre.findAll({ attributes: ['cuentaId'], raw: true }),
    Planificador.findAll({ attributes: ['cuentaId', 'nickname', 'pantallas'], raw: true }),
  ]);
  return {
    hoy, tipos: TIPOS_FALLA, ventana: VENTANA, muchas: MUCHAS, fallas,
    cuentas: cuentas.map(c => c.cuentaId).sort((a, b) => a.localeCompare(b, 'es', { numeric: true })),
    porCuenta: resumenPorCuenta(fallas, pantallasPorCuenta(pantallas), hoy),
  };
}

module.exports = { TIPOS_FALLA, pantallasPorCuenta, resumenPorCuenta, fallasCuenta };
