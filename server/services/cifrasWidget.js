// Lo que muestra el widget de Chiki en el celular: de cada módulo, cuánto está
// bien y cuánto pendiente, y en `dice` lo mismo que Chiki cuenta en la página.
// El widget no puede iniciar sesión, así que esta respuesta es PÚBLICA: solo
// lleva cantidades y frases armadas aquí con ellas. Nunca copies una respuesta de
// Chiki (trae nombres y dinero) ni agregues un nombre, teléfono, cuenta, usuario, clave,
// texto escrito por alguien ni un valor en dinero.
// Cada cifra sale del mismo servicio que su página, para que coincidan.
const { CuentaPadre, FallaCuenta, TablaCliente } = require('../models');
const { enRiesgo } = require('../bot/riesgo');
const { enCache } = require('../utils/cacheDashboard');
const { todayStr } = require('../utils/dateUtils');
const { MOTIVOS_BAJA } = require('../utils/motivosBaja');
const { calcDias, varianteDe } = require('../utils/planificadorAlerta');
const { bajasConVentas } = require('./analisisBajas');
const { calendario } = require('./calendario');
const { indicadoresOperacion } = require('./dashboardOperacion');
const { filasPlanificador, unidades } = require('./filasPlanificador');
const { recuperadosPorMes } = require('./planFinanciero');
const { servicioClientes } = require('./servicioClientes');
const { tareasDiarias } = require('./tareasDiarias');

const dia = (v) => String(v || '').slice(0, 10);
const n = (k, uno, varios) => `${k} ${k === 1 ? uno : varios}`;
// Una frase con su marca. Las pendientes en cero no se dicen
const bien = (texto) => ['bien', texto], falta = (k, uno, varios) => (k > 0 ? ['pendiente', n(k, uno, varios)] : null);
const lista = (...l) => l.filter(Boolean);
const mesAnterior = (mes) => { const [a, m] = mes.split('-').map(Number); return new Date(a, m - 2, 1).toLocaleDateString('en-CA').slice(0, 7); };

// Frases de una línea en la pantalla del widget: hasta 20 letras, lo urgente primero
function frases({ pantallas, c, cal, hoy, mes, fallas, bajas, tareas, altos, padres }) {
  const vencen = pantallas.filter(p => ['alerta', 'vencido', 'vigente'].includes(varianteDe(p))).map(p => ({ d: calcDias(p.duracionReal || p.finalizacion), u: unidades(p) })).filter(p => p.d != null);
  const entre = (a, b) => vencen.filter(p => p.d >= a && p.d <= b).reduce((s, p) => s + p.u, 0), libres = pantallas.filter(p => varianteDe(p) === 'libre').reduce((s, p) => s + unidades(p), 0);
  const pagosHoy = cal.dias.find(d => d.fecha === hoy)?.pagos.length || 0;
  const abiertas = fallas.filter(f => !f.solucionada), masVieja = Math.max(0, ...abiertas.map(f => -(calcDias(f.fecha) ?? 0)));
  const fueron = (m) => bajas.filter(b => b.categoria !== 'cambio_cuenta' && dia(b.fechaBaja).startsWith(m) && dia(b.fechaBaja) <= hoy), antes = fueron(mesAnterior(mes)).length, ahora = fueron(mes).length;
  const veces = MOTIVOS_BAJA.map(m => ({ clave: m.clave, k: [...fueron(mes), ...fueron(mesAnterior(mes))].filter(b => b.categoria === m.clave).length })).sort((a, b) => b.k - a.k)[0];
  const renovar = tareas.totales.llamar + tareas.totales.recordar, tablero = lista(
    falta(padres, 'cuenta padre', 'cuentas padre'), falta(abiertas.length, 'falla abierta', 'fallas abiertas'), falta(renovar, 'por renovar', 'por renovar'),
    falta(altos, 'podría irse', 'podrían irse'), falta(c.pagos.pendiente, 'cliente debe', 'clientes deben'));
  return {
    dashboard: tablero.length ? tablero : [bien('Nada urgente hoy')],
    planificador: lista(entre(0, 0) ? falta(entre(0, 0), 'vence hoy', 'vencen hoy') : bien('Hoy no vence nadie'), falta(entre(1, 7), 'vence en 7 días', 'vencen en 7 días'), falta(entre(-Infinity, -1), 'vencida', 'vencidas'), bien(`${c.planificador.bien} al día`), libres > 0 && bien(n(libres, 'libre', 'libres'))),
    clientes: lista(bien(n(c.clientes.bien, 'activo', 'activos')), falta(c.porVencer, 'por vencer', 'por vencer'), falta(c.vencidos, 'vencido', 'vencidos'), falta(altos, 'podría irse', 'podrían irse')),
    pagos: lista(pagosHoy ? bien(n(pagosHoy, 'pago hoy', 'pagos hoy')) : ['pendiente', 'Hoy no hay pagos'], bien(`${c.pagos.bien} en el mes`), falta(c.pagos.pendiente, 'cliente debe', 'clientes deben')),
    fallas: lista(abiertas.length ? falta(abiertas.length, 'abierta', 'abiertas') : bien('Ninguna abierta'), masVieja > 0 && ['pendiente', `Una lleva ${n(masVieja, 'día', 'días')}`], bien(`${n(c.fallas.bien, 'arreglada', 'arregladas')}`)),
    bajas: lista(ahora ? falta(ahora, 'baja este mes', 'bajas este mes') : bien('Ninguna este mes'), falta(antes, 'el mes pasado', 'el mes pasado'), veces?.k > 0 && MOTIVO[veces.clave] && ['pendiente', `Más por ${MOTIVO[veces.clave]}`], c.bajas.bien > 0 && bien(n(c.bajas.bien, 'volvió', 'volvieron'))),
  };
}
// El motivo que más se repite (este mes y el pasado), en una o dos palabras
const MOTIVO = { economico: 'precio', no_usa: 'no usarlo', senal: 'señal', dispositivo: 'el equipo', competencia: 'otro servicio', soporte: 'la atención', moroso: 'no pagar', temporal: 'una pausa' };

async function leer() {
  const hoy = todayStr(), mes = hoy.slice(0, 7), esteMes = (f) => dia(f).startsWith(mes) && dia(f) <= hoy;
  const [pantallas, { clientes }, fichas, cal, operacion, fallas, bajas, tareas, riesgo, cuentas] = await Promise.all([
    filasPlanificador(['nombre', 'apellido', 'nickname', 'pantallas', 'duracionReal', 'cortesia', 'alertaReal']),
    servicioClientes(), TablaCliente.findAll({ attributes: ['customerId'], raw: true }),
    calendario(mes), enCache('operacion', indicadoresOperacion), FallaCuenta.findAll({ attributes: ['fecha', 'solucionada'], raw: true }), bajasConVentas(),
    enCache('tareas', tareasDiarias), enRiesgo(), CuentaPadre.findAll({ attributes: ['fechaFin'], raw: true }),
  ]);
  const sonPantallas = (...v) => pantallas.filter(p => v.includes(varianteDe(p))).reduce((s, p) => s + unidades(p), 0);
  const estados = fichas.map(f => clientes[String(f.customerId ?? '').trim()]?.estado), sonClientes = (...e) => estados.filter(x => e.includes(x)).length;
  const c = {
    planificador: { bien: sonPantallas('vigente', 'cortesia'), pendiente: sonPantallas('alerta', 'vencido') }, // pantallas
    clientes: { bien: sonClientes('activo'), pendiente: sonClientes('por_vencer', 'vencido') },
    pagos: { bien: cal.dias.reduce((s, d) => s + d.pagos.length, 0), pendiente: operacion.deuda.clientes }, // pagos del mes · clientes que deben
    fallas: { bien: fallas.filter(f => esteMes(f.solucionada)).length, pendiente: fallas.filter(f => !f.solucionada).length }, // arregladas en el mes · abiertas
    bajas: { bien: recuperadosPorMes(bajas)[mes] || 0, pendiente: bajas.filter(b => b.categoria !== 'cambio_cuenta' && esteMes(b.fechaBaja) && !b.fechaRegreso).length }, // volvieron en el mes · se fueron en el mes y no han vuelto
  };
  // Igual que “Para hoy” de Chiki: vencidas o que vencen en 3 días
  const padres = cuentas.map(x => calcDias(x.fechaFin)).filter(d => d != null && d <= 3).length, altos = riesgo.filter(x => x.nivel === 'alto').length;
  return { fecha: hoy, ...c, dice: frases({ pantallas, cal, hoy, mes, fallas, bajas, tareas, altos, padres, c: { ...c, porVencer: sonClientes('por_vencer'), vencidos: sonClientes('vencido') } }) };
}
const cifrasWidget = () => enCache('cifras-widget', leer);

module.exports = { cifrasWidget };
