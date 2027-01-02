// Las seis cifras que muestra el widget de Chiki en el celular, una por canal.
// El widget no puede iniciar sesión, así que esta respuesta es PÚBLICA: solo
// lleva cantidades y un porcentaje. Nunca agregues aquí un nombre, teléfono,
// cuenta, usuario, clave ni un valor en dinero.
// Cada cifra sale del mismo servicio que su página, para que coincidan.
const { Baja, CuentaPadre, FallaCuenta } = require('../models');
const { enCache } = require('../utils/cacheDashboard');
const { todayStr } = require('../utils/dateUtils');
const { categoriaMotivo } = require('../utils/motivosBaja');
const { calcDias } = require('../utils/planificadorAlerta');
const { calendario } = require('./calendario');
const { planFinanciero } = require('./planFinanciero');

const DIAS_PADRE = 7;

async function leer() {
  const hoy = todayStr(), mes = hoy.slice(0, 7);
  const [cal, fallas, cuentas, plan, bajas] = await Promise.all([
    calendario(mes), FallaCuenta.count({ where: { solucionada: null } }),
    CuentaPadre.findAll({ attributes: ['fechaFin'], raw: true }), enCache('plan-financiero', () => planFinanciero()),
    Baja.findAll({ attributes: ['fechaBaja', 'motivo'], raw: true }),
  ]);
  const dia = cal.dias.find(d => d.fecha === hoy) || { vencen: [], pagos: [] };
  const padres = cuentas.map(c => calcDias(c.fechaFin)).filter(d => d != null);
  const meta = Number(plan.meta?.ingresos) || 0;
  return {
    fecha: hoy,
    // Un cliente con varias pantallas cuenta una vez
    vencenHoy: new Set(dia.vencen.map(v => v.id || v.nombre)).size,
    pagosHoy: dia.pagos.length,
    fallasAbiertas: fallas,
    padresVencidas: padres.filter(d => d < 0).length,
    padresPorVencer: padres.filter(d => d >= 0 && d <= DIAS_PADRE).length,
    metaPorcentaje: meta > 0 ? Math.round((plan.actual.ingresos / meta) * 100) : null, // sin meta escrita no se inventa
    bajasMes: bajas.filter(b => { const f = String(b.fechaBaja || '').slice(0, 10); return f.startsWith(mes) && f <= hoy && categoriaMotivo(b.motivo).clave !== 'cambio_cuenta'; }).length,
  };
}
const cifrasWidget = () => enCache('cifras-widget', leer);

module.exports = { cifrasWidget, DIAS_PADRE };
