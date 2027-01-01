// Lo que la persona opina de cada respuesta. Un pulgar abajo además guarda la
// pregunta, sin nombres ni números, con las que hay que enseñarle (aprender.js).
const { BotOpinion } = require('../models');
const { todayStr } = require('../utils/dateUtils');
const { apuntar } = require('./aprender');
const { EJEMPLO_DE } = require('./intenciones');
const { aprende } = require('./limites');
const { recortar } = require('./texto');

const TEMA = { ventas_dia: 'Ventas por día', fallas_equipo: '¿Qué equipo falla más?', fallas_lugar: '¿Dónde estuvo el problema?', fallas_resueltas: 'Casos resueltos y pendientes', factor: '¿Quiénes se van más?', renovacion_paso: 'Primera, segunda y tercera renovación', meta: 'Metas del mes', cambio_ingreso: '¿Por qué cambió el ingreso?', repiten: 'Clientes recurrentes', recuperados: 'Clientes recuperados', ofertas_sirven: '¿Sirven las ofertas de regreso?', ingresos_pais: 'Ingresos de un país', tasa_renovacion: 'Tasa de renovación', tasa_recuperacion: 'Recuperación después de vencer', equipos_clientes: 'Equipos de los clientes', arpu: 'Pago mensual por cliente', kpis: 'Indicadores de la suscripción', calendario: 'Calendario del mes', cascada: 'Clientes que llegan y se van', arbol_casos: 'Árbol de bajas y fallas', cambios_plan: 'Cambios de plan', vendedor: 'Ventas por vendedor', graficar: 'Gráficas', comparar_fechas: 'Comparar semanas y días', falta_para: 'Cuánto falta para un valor', precio: 'Cambiar el precio', ventas_mes: 'Ventas por mes', de_esos: 'Seguir con una lista', riesgo: '¿Qué clientes podrían irse?', al_dia: 'Ponme al día', anio_pasado: '¿En qué superamos el año pasado?', bajas_activas: 'Bajas que siguen activas', conclusiones: 'Conclusiones financieras', estado_resultados: 'Estado de resultados', indicadores: 'Indicadores financieros', balance: 'Balance', escenarios: 'Escenarios de caja', retiro: '¿Cuánto puedo retirar?', recortes: '¿Qué gasto puedo recortar?', impuestos: 'Impuestos', seccion: 'Secciones de los análisis', mapa: '¿Dónde veo…?', como_equipo: 'Pasos en el equipo', mensaje_cliente: 'Mensajes de clientes', como_se_hace: '¿Cómo hago…?', cliente: 'Datos de un cliente', explorar: 'Cruces de datos', investigar: 'Investigaciones' };
const n = (k, uno, varios) => `${k} ${k === 1 ? uno : varios}`;

async function opinar({ intencion, util, pregunta }) {
  if (!aprende()) return false;
  const [fila] = await BotOpinion.findOrCreate({ where: { intencion }, defaults: { intencion, ultima: todayStr() } });
  await fila.increment(util ? 'buenas' : 'malas');
  await fila.update({ ultima: todayStr() });
  if (!util && pregunta) await apuntar(pregunta, 'equivocada');
  return true;
}

async function opiniones() {
  const l = await BotOpinion.findAll({ raw: true }), buenas = l.reduce((s, x) => s + x.buenas, 0), malas = l.reduce((s, x) => s + x.malas, 0);
  if (!buenas && !malas) return { texto: 'Aún no has calificado mis respuestas. Toca el pulgar arriba o abajo debajo de cada una.' };
  const flojas = l.filter(x => x.malas).sort((a, b) => b.malas - a.malas || a.buenas - b.buenas);
  return {
    texto: `Has calificado ${n(buenas + malas, 'respuesta', 'respuestas')}: ${n(buenas, 'buena', 'buenas')} y ${n(malas, 'mala', 'malas')}.${flojas.length ? ' Abajo van los temas donde más he fallado.' : ''}`,
    ...recortar(flojas.map(x => ({ titulo: TEMA[x.intencion] || EJEMPLO_DE[x.intencion] || x.intencion.replace(/_/g, ' '), detalle: `${n(x.malas, 'mala', 'malas')} · ${n(x.buenas, 'buena', 'buenas')}` }))), sugerencias: ['¿Qué preguntas no entendiste?'],
  };
}

module.exports = { opinar, opiniones };
