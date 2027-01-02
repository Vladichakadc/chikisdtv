// Las preguntas que cada página de análisis trae escritas como título. Cada una
// se contesta con el mismo servicio que alimenta esa página, para que Chiki y la
// pantalla digan lo mismo. Las que otra consulta ya sabe se reescriben (OTRAS).
const { analisisPagos } = require('../services/analisisPagos');
const { analisisBajas } = require('../services/analisisBajas');
const { analisisFinanciero, claveMes } = require('../services/finanzas');
const { analisisRetencion } = require('../services/retencion');
const { factoresBaja } = require('../services/factoresBaja');
const { arbolIngresos } = require('../services/arbolIngresos');
const { servicioClientes } = require('../services/servicioClientes');
const { CostoPantalla, TablaCliente } = require('../models');
const { ponderado } = require('./consultasNegocio');
const { mesesCorridos } = require('../utils/corridos');
const { todayStr } = require('../utils/dateUtils');
const { periodoDe, nombreMes } = require('./entidades');
const { limpio, seccionLlamada, enPantalla, responderMapa, pideMapa } = require('./mapa');
const { conBarras } = require('./graficos');
const { cop, plano, recortar } = require('./texto');

const n = (k, uno, varios) => `${k} ${k === 1 ? uno : varios}`;
const pct = (v) => (v == null ? 'sin datos' : `${String(Math.round(v * 10) / 10).replace('.', ',')}%`);
const signo = (v) => `${v < 0 ? '-' : ''}${cop(Math.abs(v))}`;
const fila = (titulo, detalle) => ({ titulo, detalle });
const suma = (l, f) => l.reduce((s, x) => s + (Number(f(x)) || 0), 0);
const ir = (texto, a) => [{ texto: `Abrir ${texto}`, a }];
const PAGOS = ir('Análisis de Pagos', '/admin/analisis-pagos'), BAJAS = ir('Análisis de Bajas', '/admin/analisis-bajas'), RETENCION = ir('Análisis Retención', '/admin/retencion');
const CLIENTES = ir('Análisis Clientes', '/admin/analisis-clientes'), EQUIPOS = ir('Análisis Dispositivos', '/admin/analisis-dispositivos'), COSTO = ir('Análisis Costo Pantalla', '/admin/analisis-costo-pantalla'), FINANZAS = ir('Análisis Financiero', '/admin/analisis-financiero');
const POCOS = 5; // con menos casos es una pista, no un patrón
const pista = (k) => (k < POCOS ? ' Son pocos casos: tómalo como una pista.' : '');

// ── Pagos: últimos 12 meses con el que va en curso, como abre la página ──
const reparto = async (campo, que, de = 'licencias y equipos') => {
  const l = (await analisisPagos({})).distribucion.ultimos12[campo].filter(x => x.ventas);
  if (!l.length) return { texto: `No hay pagos de ${de} en los últimos 12 meses.`, enlaces: PAGOS };
  return { texto: `${que(l[0])}: ${cop(l[0].ingresos)}, el ${pct(l[0].pct)} de lo que entró por ${de} en los últimos 12 meses, hasta hoy.`, ...recortar(l.map(x => fila(x.nombre, `${cop(x.ingresos)} · ${pct(x.pct)} · ${n(x.ventas, 'pago', 'pagos')}`))), enlaces: PAGOS };
};
const ingresosPlan = () => reparto('planes', x => `El plan que más ingreso trae es ${x.nombre}`, 'licencias');
const ingresosTipo = () => reparto('tiposCliente', x => (x.nombre === 'Sin tipo' ? 'La mayor parte viene de clientes sin tipo registrado' : `El tipo de cliente que más paga es ${x.nombre}`));

// ── Retención: todos los que tienen activación registrada ──
const grupoRetencion = (campo, que, unidad) => async () => {
  const r = await analisisRetencion({}), l = r[campo].filter(x => x.clientes);
  if (!l.length) return { texto: 'Aún no hay activaciones suficientes para medirlo.', enlaces: RETENCION };
  const buenos = l.filter(x => x.clientes >= POCOS && !/^sin /i.test(x.nombre)), mejor = [...buenos].sort((a, b) => b.pct - a.pct)[0];
  return { texto: `${que(l, mejor)} Cuenta hasta hoy.`, ...recortar(l.map(x => fila(x.nombre, `${n(x.clientes, unidad, `${unidad}s`)} · ${x.siguen === 1 ? 'sigue 1' : `siguen ${x.siguen}`} (${pct(x.pct)})`))), enlaces: RETENCION };
};
const masSeQueda = (l, m) => (m ? `El grupo que más se queda es ${m.nombre}: siguen ${m.siguen} de ${m.clientes} (${pct(m.pct)}).` : `Ningún grupo tiene ${POCOS} clientes o más para comparar en serio.`);
const planEntrada = grupoRetencion('porPlanEntrada', (l, m) => `La mayoría entra con ${l.reduce((a, b) => (b.clientes > a.clientes ? b : a)).nombre}. ${m && l.length > 1 ? masSeQueda(l, m) : ''}`.trim(), 'cliente');
const tipoSeQueda = grupoRetencion('porTipo', masSeQueda, 'cliente'), paisSeQueda = grupoRetencion('porPais', masSeQueda, 'cliente');
async function mesEnQueSeVan() {
  const r = await analisisRetencion({}), c = r.momentoCritico, l = r.salidas.filter(s => s.base && s.seVan);
  if (!c || !l.length) return { texto: 'Aún no hay salidas suficientes para saber en qué mes se van.', enlaces: RETENCION };
  return { texto: `El momento más delicado es el mes ${c.mes} con el servicio: ahí se va el ${pct(c.pct)}, ${c.seVan} de ${c.base}.${pista(c.seVan)}`, ...recortar(l.map(s => fila(`A los ${s.mes === 1 ? '1 mes' : `${s.mes} meses`}`.replace('los 1', '1'), `se ${s.seVan === 1 ? 'fue 1' : `fueron ${s.seVan}`} de ${s.base} · ${pct(s.pct)}`))), enlaces: RETENCION, sugerencias: ['¿Cuántas bajas hubo cada mes?'] };
}
// Mismos números de la pestaña «Por qué se van». Solo afirma lo que es claro
async function quienesSeVan() {
  const d = await factoresBaja(), enlaces = ir('Por qué se van', '/admin/retencion?vista=factores');
  if (!d.clientes || !d.factores.length) return { texto: 'Aún no hay clientes suficientes para comparar quiénes se van más.', enlaces };
  const todos = d.factores.flatMap(f => f.grupos.map(g => ({ ...g, factor: f.titulo, promedio: f.promedio }))), claros = todos.filter(g => g.clara && g.dif > 0).sort((a, b) => b.dif - a.dif), p = claros[0];
  return {
    texto: `En 12 meses se fueron ${d.seFueron} de ${d.clientes} clientes con servicio, el ${pct(d.promedio)}. ${p ? `Donde más se van es en «${p.nombre}» (${p.factor.toLowerCase()}): ${p.seFueron} de ${p.clientes}, el ${pct(p.pct)}. Van juntos, pero eso no prueba que sea la causa.` : 'Ningún grupo se va claramente más que los demás: con estos casos, las diferencias pueden ser casualidad.'}`,
    ...recortar((claros.length ? claros : [...todos].sort((a, b) => b.dif - a.dif)).map(g => fila(`${g.factor}: ${g.nombre}`, `${pct(g.pct)} · ${g.seFueron} de ${g.clientes}${g.clara ? '' : ' · puede ser casualidad'}`))), enlaces, sugerencias: ['¿En qué renovación se pierden?', '¿Quién podría irse?'],
  };
}
async function embudoRenovaciones() {
  const { embudo: e } = await factoresBaja(), enlaces = ir('Por qué se van', '/admin/retencion?vista=factores');
  if (!e.activaron) return { texto: 'Aún no hay clientes con activación registrada.', enlaces };
  const con = e.pasos.filter(p => p.pct != null && p.renovaron + p.noVolvieron >= 5), peor = con.length ? con.reduce((a, p) => (p.pct < a.pct ? p : a)) : null, nadie = peor && !peor.noVolvieron;
  return {
    texto: `Activaron ${n(e.activaron, 'cliente', 'clientes')}. ${nadie ? 'Nadie se ha perdido: todos a quienes ya les tocaba renovar volvieron.' : peor ? `Donde más se pierden es en la ${peor.renovacion}.ª renovación: de ${peor.renovaron + peor.noVolvieron} a quienes ya les tocaba, ${peor.noVolvieron} no ${peor.noVolvieron === 1 ? 'volvió' : 'volvieron'}.` : 'Aún hay muy pocos a los que ya les tocaba renovar.'}`,
    filas: e.pasos.map(p => fila(`${p.renovacion}.ª renovación`, `${p.renovaron} renovaron · ${p.noVolvieron} no volvieron · a ${p.pendientes} aún no les toca`)), enlaces,
  };
}
async function porQueCambio() {
  const a = await arbolIngresos({ periodo: 'doce', contra: 'anterior', camino: [] }), t = a.niveles[0], enlaces = ir('Por qué cambió', '/admin/analisis-financiero?vista=cambio');
  if (!t.antes) return { texto: 'Para eso se comparan 24 meses y todavía no los hay.', enlaces, sugerencias: ['¿Por qué cambió el ingreso este mes?'] };
  const plan = a.dimensiones.find(d => d.clave === 'plan'), m = plan.grupos.find(g => Math.sign(g.cambio) === Math.sign(t.cambio));
  return {
    texto: `${t.cambio ? `El ingreso de 12 meses ${t.cambio > 0 ? 'subió' : 'bajó'} ${cop(Math.abs(t.cambio))}: de ${cop(t.antes)} a ${cop(t.ahora)}.` : `El ingreso de 12 meses quedó igual: ${cop(t.ahora)}.`}${m && t.cambio ? ` Lo que más pesó: ${m.valor}, con ${m.cambio > 0 ? '+' : '-'}${cop(Math.abs(m.cambio))}.` : ''} En la página puedes abrirlo por país, tipo de cliente o medio de pago.`,
    ...recortar(plan.grupos.map(g => fila(g.valor, `${g.cambio > 0 ? '+' : ''}${signo(g.cambio)} · de ${cop(g.antes)} a ${cop(g.ahora)}`))), enlaces,
  };
}
async function antiguedad() {
  const l = (await analisisRetencion({})).antiguedad, total = suma(l, x => x.clientes);
  if (!total) return { texto: 'Aún no hay clientes con activación registrada que sigan contigo.', enlaces: RETENCION };
  const m = l.reduce((a, b) => (b.clientes > a.clientes ? b : a));
  return { texto: `De ${n(total, 'cliente que sigue', 'clientes que siguen')} contigo, el grupo más grande lleva ${plano(m.tramo)}: ${m.clientes}, el ${pct((m.clientes / total) * 100)}.`, filas: l.map(x => fila(x.tramo, `${n(x.clientes, 'cliente', 'clientes')} · ${pct((x.clientes / total) * 100)}`)), enlaces: RETENCION };
}
async function nuevosSeQuedan() {
  const l = (await analisisRetencion({})).porAnio.map(a => ({ ...a, tres: a.curva[3] ?? null })).sort((a, b) => a.anio.localeCompare(b.anio)), medidos = l.filter(a => a.tres != null), [antes, ahora] = medidos.slice(-2);
  return {
    texto: medidos.length < 2 ? 'Todavía no hay dos años de activaciones con 3 meses cumplidos para comparar.' : `A los 3 meses seguía el ${pct(ahora.tres)} de los que entraron en ${ahora.anio}, contra el ${pct(antes.tres)} de los de ${antes.anio}: ${ahora.tres > antes.tres ? 'los nuevos se quedan más' : ahora.tres < antes.tres ? 'los nuevos se quedan menos' : 'se quedan igual'}.${pista(Math.min(ahora.clientes, antes.clientes))}`,
    filas: l.map(a => fila(a.anio, `${n(a.clientes, 'cliente activado', 'clientes activados')} · a los 3 meses ${a.tres == null ? 'aún sin medir' : pct(a.tres)}`)), enlaces: RETENCION,
  };
}

// ── Bajas: últimos 12 meses y lo que va de este ──
async function bajasPlan() {
  const r = await analisisBajas({ filtros: {} }), l = r.porPeriodo.ultimos12.porPlan, total = r.porPeriodo.ultimos12.resumen.bajas;
  if (!l.length) return { texto: 'No hay bajas registradas en los últimos 12 meses.', enlaces: BAJAS };
  const motivo = (p) => { const [m] = r.catalogo.filter(c => p[c.clave]).sort((a, b) => p[b.clave] - p[a.clave]); return m ? ` · más por "${m.nombre}" (${p[m.clave]})` : ''; };
  return { texto: `De las ${total} bajas de los últimos 12 meses, ${l[0].bajas} tenían ${l[0].plan}. Es el total: un plan con más clientes también tiene más bajas.${pista(total)}`, ...recortar(l.map(p => fila(p.plan, `${n(p.bajas, 'baja', 'bajas')}${motivo(p)}`))), enlaces: BAJAS };
}

// ── Clientes ──
const ESTADOS = [['activo', 'Activos'], ['por_vencer', 'Por vencer'], ['vencido', 'Vencidos'], ['sin_servicio', 'Sin servicio']];
const conEstado = async () => {
  const [{ clientes }, fichas] = await Promise.all([servicioClientes(), TablaCliente.findAll({ attributes: ['customerId'], raw: true })]);
  return fichas.map(f => clientes[String(f.customerId ?? '').trim()] || { estado: 'sin_servicio', diasSinPagar: null });
};
async function estadoServicio() {
  const l = await conEstado(), g = ESTADOS.map(([k, nombre]) => ({ k, nombre, c: l.filter(x => x.estado === k).length })), v = (k) => g.find(x => x.k === k).c, con = l.length - v('sin_servicio');
  return { texto: l.length ? `De ${n(l.length, 'cliente registrado', 'clientes registrados')}, ${con} ${con === 1 ? 'tiene' : 'tienen'} servicio: ${n(v('activo'), 'activo', 'activos')}, ${v('por_vencer')} por vencer y ${n(v('vencido'), 'vencido', 'vencidos')}.` : 'No hay clientes registrados.', filas: g.map(x => fila(x.nombre, `${n(x.c, 'cliente', 'clientes')} · ${pct(l.length ? (x.c / l.length) * 100 : 0)}`)), enlaces: CLIENTES };
}
const TRAMOS = [['0 a 30 días', 30], ['31 a 60 días', 60], ['61 a 90 días', 90], ['91 a 180 días', 180], ['Más de 180 días', Infinity]];
async function ultimoPago() {
  const l = await conEstado(), g = [...TRAMOS.map(([t]) => t), 'Nunca'].map(t => ({ t, c: 0 }));
  for (const x of l) g[x.diasSinPagar == null ? TRAMOS.length : TRAMOS.findIndex(([, tope]) => x.diasSinPagar <= tope)].c += 1;
  return { texto: l.length ? `${g[0].c} de ${n(l.length, 'cliente registrado', 'clientes registrados')} ${g[0].c === 1 ? 'pagó' : 'pagaron'} en los últimos 30 días.` : 'No hay clientes registrados.', filas: g.map(x => fila(x.t, n(x.c, 'cliente', 'clientes'))), nota: 'Días desde su último pago de licencia. Incluye a quienes ya no tienen servicio.', enlaces: CLIENTES };
}

// ── Equipos ──
async function equiposMes() {
  const l = (await analisisFinanciero({ lineas: ['Equipos'] })).serie.slice(-13).filter(m => m.unidades || m.ingEquipos).reverse();
  if (!l.length) return { texto: 'No hay ventas de equipos en los últimos 12 meses.', enlaces: EQUIPOS };
  const m = l.reduce((a, b) => (b.unidades > a.unidades ? b : a));
  return { texto: `En los últimos 12 meses y lo que va de este vendiste ${n(suma(l, x => x.unidades), 'equipo', 'equipos')} por ${cop(suma(l, x => x.ingEquipos))}. El mes con más ventas fue ${nombreMes(m.mes)}, con ${m.unidades}.`, ...recortar(l.map(x => fila(nombreMes(x.mes), `${n(x.unidades, 'equipo', 'equipos')} · ${cop(x.ingEquipos)} · ganancia ${signo(x.ingEquipos - x.costoEquipos)}`))), enlaces: EQUIPOS };
}
const MARCAS = [['Fire TV', /fire/], ['ONN', /onn/], ['Xiaomi', /xiaomi/], ['Otras', /./]];
async function equiposPor(marca) {
  const { tiposEquipo: t } = await analisisFinanciero({ lineas: ['Equipos'] });
  if (!t.length) return { texto: 'No hay ventas de equipos registradas.', enlaces: EQUIPOS };
  const l = !marca ? t : MARCAS.map(([nombre, re]) => t.filter(x => MARCAS.find(([, r]) => r.test(plano(x.nombre)))?.[1] === re).reduce((a, x) => ({ nombre, unidades: a.unidades + x.unidades, ingresos: a.ingresos + x.ingresos, ganancia: a.ganancia + x.ganancia, sinCosto: a.sinCosto + x.sinCosto }), { nombre, unidades: 0, ingresos: 0, ganancia: 0, sinCosto: 0 })).filter(x => x.unidades);
  const porGanancia = marca === false, o = [...l].sort((a, b) => (porGanancia ? b.ganancia - a.ganancia : b.unidades - a.unidades)), sin = suma(l, x => x.sinCosto);
  return { texto: `${porGanancia ? `El equipo que más ganancia ha dejado es ${o[0].nombre}: ${signo(o[0].ganancia)}` : `${marca ? 'La marca' : 'El equipo'} que más se vende es ${o[0].nombre}: ${o[0].unidades} de ${n(suma(l, x => x.unidades), 'equipo', 'equipos')}`}, en todo el historial.${sin ? ` Ojo: ${n(sin, 'venta no tiene', 'ventas no tienen')} costo registrado, así que la ganancia real es menor.` : ''}`, ...recortar(o.map(x => fila(x.nombre, `${n(x.unidades, 'equipo', 'equipos')} · ${cop(x.ingresos)} · ganancia ${signo(x.ganancia)}`))), enlaces: EQUIPOS };
}

// ── Costo por pantalla y gasto, año por año ──
async function costoAnual() {
  const l = (await CostoPantalla.findAll({ attributes: ['anio', 'mes', 'itemQuantity', 'costoCOP', 'impuesto4x100COP', 'costoPantallaCOP'], raw: true })).map(f => ({ ...f, a: claveMes(f)?.slice(0, 4) })).filter(f => f.a);
  const g = [...new Set(l.map(f => f.a))].sort().reverse().map((a) => { const x = l.filter(f => f.a === a); return { a, k: x.length, pantalla: ponderado(x, 'costoPantallaCOP', 'itemQuantity'), gasto: suma(x, f => Number(f.costoCOP) + (Number(f.impuesto4x100COP) || 0)) }; });
  if (!g.length) return { texto: 'No hay recargas registradas.', enlaces: COSTO };
  const con = g.filter(x => x.pantalla), v = con.length > 1 ? ((con[0].pantalla - con[1].pantalla) / con[1].pantalla) * 100 : null;
  return { texto: con.length ? `En ${con[0].a} cada pantalla cuesta en promedio ${cop(con[0].pantalla)} al mes${v == null ? '' : `, ${v >= 0 ? 'más' : 'menos'} que en ${con[1].a} (${v >= 0 ? '+' : ''}${pct(v)})`}.` : 'Las recargas no tienen costo por pantalla registrado.', filas: conBarras(g.map(x => fila(x.a, `${x.pantalla ? `${cop(x.pantalla)} por pantalla` : 'sin costo por pantalla'} · ${cop(x.gasto)} en ${n(x.k, 'recarga', 'recargas')}`)), g.map(x => x.pantalla || 0)), enlaces: COSTO };
}

// ── Vista para inversionistas: 12 meses hasta hoy contra los 12 anteriores ──
const CAMPOS = [['Licencias', 'ingLicencias', 1], ['Equipos', 'ingEquipos', 1], ['Recargas', 'recargas', -1], ['4x1000', 'impuesto', -1], ['Costo de equipos', 'costoEquipos', -1]];
async function docePor2() {
  const serie = mesesCorridos((await analisisFinanciero({})).serie, ['ingresos', 'ganancia', ...CAMPOS.map(c => c[1])], todayStr().slice(0, 7));
  const total = (l) => ({ ingresos: suma(l, m => m.ingresos), ganancia: suma(l, m => m.ganancia), ...Object.fromEntries(CAMPOS.map(([, c]) => [c, suma(l, m => m[c])])) });
  return { ahora: total(serie.slice(-12)), antes: serie.length >= 24 ? total(serie.slice(-24, -12)) : null };
}
const FALTAN = { texto: 'Para eso se comparan 24 meses y todavía no los hay.', enlaces: FINANZAS };
async function regla40() {
  const { ahora: a, antes: b } = await docePor2();
  if (!b || !(b.ingresos > 0) || !(a.ingresos > 0)) return FALTAN;
  const crece = ((a.ingresos - b.ingresos) / b.ingresos) * 100, margen = (a.ganancia / a.ingresos) * 100, t = Math.round((crece + margen) * 10) / 10;
  return { texto: `Tu regla del 40 da ${String(t).replace('.', ',')}: ${t >= 40 ? 'está sana, porque pasa de 40' : 'está por debajo de 40, que es lo sano'}. Suma cuánto crecen los ingresos y qué margen dejan, en 12 meses hasta hoy.`, filas: [fila('Crecimiento de los ingresos', pct(crece)), fila('Margen, antes de gastos fijos', pct(margen))], enlaces: FINANZAS };
}
async function puente() {
  const { ahora: a, antes: b } = await docePor2();
  if (!b) return { ...FALTAN, sugerencias: ['¿Por qué cambió el ingreso este mes?'] };
  const pasos = CAMPOS.map(([nombre, c, s]) => ({ nombre, efecto: s * (a[c] - b[c]) })).filter(p => p.efecto).sort((x, y) => Math.abs(y.efecto) - Math.abs(x.efecto)), d = a.ganancia - b.ganancia;
  return { texto: d ? `La ganancia de 12 meses ${d > 0 ? 'subió' : 'bajó'} ${cop(Math.abs(d))}: de ${signo(b.ganancia)} a ${signo(a.ganancia)}. Lo que más pesó: ${pasos[0].nombre.toLowerCase()}, con ${pasos[0].efecto > 0 ? '+' : '-'}${cop(Math.abs(pasos[0].efecto))}.` : `La ganancia de 12 meses quedó igual: ${signo(a.ganancia)}.`, filas: pasos.map(p => fila(p.nombre, `${p.efecto > 0 ? 'suma' : 'resta'} ${cop(Math.abs(p.efecto))}`)), nota: 'Últimos 12 meses, hasta hoy, contra los 12 anteriores, antes de gastos fijos.', enlaces: FINANZAS };
}

// [función, títulos de la página, otras maneras de pedirlo]
const PROPIAS = [
  [ingresosPlan, ['¿Qué planes pagan más?', '¿Qué planes traen el ingreso?', 'Ingresos y costo por plan'], /\b(ingresos?|recaudo|plata|ventas?) (de |por )?(cada |por )?plan(es)?$|\bplan(es)? (me )?(trae|traen|deja|dejan|da|dan|aporta|aportan) (mas )?(ingresos?|plata|dinero)\b|\bplan(es)? (me )?(trae|traen) mas (ingresos?|plata)\b/],
  [ingresosTipo, ['¿Qué tipo de cliente paga más?'], null],
  [planEntrada, ['¿Con qué plan entran?', 'Según el plan con el que entran'], /\bcon que plan(es)? (entran|empiezan|llegan|arrancan|comienzan)\b|\bactivaciones por plan\b/],
  [tipoSeQueda, ['¿Qué tipo de cliente se queda más?'], null], [paisSeQueda, ['¿En qué país se quedan más?'], null],
  [quienesSeVan, ['¿Quiénes se van más?'], /\b(quienes|que (tipo de )?clientes?) se (va|van) mas\b|\bque (influye|afecta|tienen en comun)\b.*\b(bajas|cancelaciones|se (van|fueron))\b|\bfactores de (las )?(bajas|cancelacion(es)?)\b/],
  [embudoRenovaciones, ['¿En qué renovación se pierden?'], /\bembudo( de renovaciones)?\b|\b(en )?(que|cual) renovacion se (pierden|van|caen)\b/],
  [porQueCambio, ['¿Por qué cambió el ingreso?'], null],
  [mesEnQueSeVan, ['¿En qué mes se van?'], /\ba los cuantos meses se van\b/],
  [antiguedad, ['¿Hace cuánto están con nosotros?'], /\b(antiguedad de (los|mis) clientes|clientes por antiguedad)\b/],
  [nuevosSeQuedan, ['¿Los clientes nuevos se quedan más?'], null],
  [bajasPlan, ['¿El motivo cambia según el plan?', '¿Qué plan tenían?'], /\b(bajas|motivos?( de baja)?) (por|segun el|de cada) plan(es)?\b/],
  [estadoServicio, ['¿Cómo está su servicio?', 'Estado del servicio'], /\bclientes? (vigentes|activos),? (por vencer )?y vencidos\b|\bestado del servicio de (los|mis) clientes\b/],
  [ultimoPago, ['¿Hace cuánto pagaron?'], /\bcuando (pagaron|fue el pago) por ultima vez\b/],
  [equiposMes, ['Equipos vendidos por mes'], /\bequipos?\b.*\bvend\w*\b.*\b(por|cada) mes\b|\bventas? de equipos (por|cada) mes\b/],
  [() => equiposPor(true), ['¿Qué marca se vende más?'], /\b(que|cual) marca\b.*\b(vend\w*|sale) mas\b/],
  [() => equiposPor(), ['Equipos vendidos por dispositivo', 'Detalle por dispositivo'], null], [() => equiposPor(false), ['Utilidad por dispositivo'], /\b(que|cual) equipo (me )?(deja|dejo|da) mas (ganancia|utilidad)\b/],
  [costoAnual, ['Costo por pantalla, año por año', 'Gasto total, año por año'], /\bcosto (por|de cada|de la) pantalla (por|cada) ano\b|\bgasto en recargas (por|cada) ano\b/],
  [regla40, ['Regla del 40'], /\bregla (del|de los) 40\b/], [puente, ['¿Qué movió la ganancia?'], null],
];
// Títulos que otra consulta contesta bien si se le pregunta con sus palabras
const OTRAS = {
  'Calendario del mes': 'calendario de vencimientos', '¿Cómo cambió el número de clientes?': '¿con cuántos clientes empecé el mes?', '¿De dónde salen las bajas?': '¿de dónde salen las bajas?', '¿De dónde salen las fallas?': '¿de dónde salen las fallas?', '¿A qué plan se pasan al renovar?': '¿a qué plan se pasan?',
  '¿Qué parte renueva cada mes?': '¿cuál es la tasa de renovación?', '¿Pagan a tiempo o después de vencer?': '¿cuál es la tasa de recuperación?', '¿Qué plan se renueva más?': '¿cuál es la tasa de renovación?', '¿En qué equipo ven el servicio?': '¿qué equipos usan mis clientes?',
  '¿Cuánto entra cada día?': 'ventas por día', '¿De qué país entra más?': 'ingresos por país', '¿Qué equipo falla más?': '¿qué equipo falla más?', '¿Dónde estuvo el problema?': '¿dónde estuvo el problema de las fallas?', 'Clientes que podrían irse': '¿quiénes podrían irse?',
  'Listos': '¿cómo importo los contactos del celular?', 'Para revisar': '¿cómo importo los contactos del celular?', 'Posibles contactos': '¿cómo importo los contactos del celular?', 'Tienen otro número': '¿cómo importo los contactos del celular?', 'No los encontré': '¿cómo importo los contactos del celular?',
  'Guías paso a paso': '¿cómo instalo una aplicación con Downloader?', 'Qué puede fallar': null, 'Causas más comunes': '¿qué causa se repite más en las fallas?', 'Para quien atiende': null,
  'Estado de las cuentas': 'mapa de cuentas', 'Incidentes abiertos': '¿qué fallas hay abiertas?', 'Disponibilidad del servicio': 'disponibilidad', 'Entran y se arreglan': 'fallas que entran y se arreglan', 'Mapa de calor de reportes': 'mapa de calor de fallas', 'Últimos movimientos': 'últimos movimientos de fallas', 'Lo que más falla': '¿qué falla más?', 'Cuentas con más fallas': '¿qué cuentas fallan más?',
  'Fallas sin arreglar': '¿qué fallas hay abiertas?', 'Reportes por mes': null, 'Bajas en 12 meses': '¿por qué se van los clientes?', 'Bajas de clientes': '¿por qué se van los clientes?', 'Pantallas sin servicio hoy': '¿qué fallas hay abiertas?',
  '¿Renovaciones o clientes nuevos?': '¿renovaciones o clientes nuevos, qué entra más?', 'Tipo de pago': '¿renovaciones o clientes nuevos, qué entra más?',
  '¿Cuánto cuesta cada motivo?': '¿cuánto ingreso mensual perdí por cada motivo de baja?', 'Ingreso mensual perdido por mes': null, '¿Cuánto tiempo alcanzaron a estar?': '¿cuánto duraron los que se fueron?',
  '¿Cuándo se fueron?': '¿cuántas bajas hubo cada mes?', '¿Qué motivos se recuperan más?': '¿qué motivo se recupera más?', '¿Volvieron?': '¿cuántos de los que se fueron volvieron?', 'Detalle por motivo': '¿por qué se van?',
  '¿Qué medio sale más barato?': null, '¿Y si se mueve el dólar?': null, '¿Conviene recargar más cuentas a la vez?': null, 'Créditos recargados': '¿cuántos créditos recargué?', 'Créditos recargados, año por año': '¿cuántos créditos recargué cada año?', 'Detalle de recargas': '¿cuáles fueron las últimas recargas?',
  '¿Cuántos siguen en garantía?': '¿quiénes tienen equipos en garantía?', 'Ingresos y costo por mes': null, '¿Por dónde entra la plata?': '¿por qué medio me pagan más?', '¿De quién depende el recaudo?': '¿de cuántos clientes depende?',
  '¿En qué meses entra más?': '¿cuál fue el mejor mes?', '¿Vamos mejor que el año pasado?': 'compara este año con el año pasado', 'Detalle por mes': null, 'Cliente por cliente': null, 'Detalle por mes de activación': null,
  'Clientes que llegan y que se van': '¿cuántos clientes llegaron y se fueron cada mes?', 'Clientes que llegan y que se van cada mes': '¿cuántos clientes llegaron y se fueron cada mes?', '¿A dónde se va cada peso?': 'estado de resultados', '¿De dónde viene el ingreso?': '¿licencias o equipos?',
  '¿Cuánto te quedó cada mes?': null, 'Capacidad del servicio': '¿cuántas pantallas libres hay?', 'Clientes con servicio': '¿cuántos clientes tengo?', 'Requiere tu atención': '¿qué tengo pendiente hoy?', 'Por cobrar': '¿quién me debe?', 'Recordar uno por uno': '¿qué tengo pendiente hoy?',
  'Ingresos de 12 meses': 'estado de resultados', 'Año por año': 'ingresos por año', 'Ganancia acumulada': 'ingresos por año', '¿De qué se compone el costo?': null, 'Inversión total': '¿cuánto he invertido en equipos?', 'Inversión por proveedor': '¿a qué proveedor le compré?', '¿Cuánto lleva guardado?': '¿cuánto lleva guardado cada equipo?',
  'Tiempo en bodega': '¿cuánto lleva guardado cada equipo?', 'Capital en bodega': '¿cuánto capital tengo en bodega?', 'Capital y ganancia por referencia': '¿cuánto capital tengo en bodega?', 'En bodega': '¿qué equipos hay disponibles?', 'Existencias por referencia': '¿qué equipos hay disponibles?', '¿En qué estado está el inventario?': '¿qué equipos hay disponibles?',
  'Ganancia potencial': '¿qué referencia deja más utilidad?', 'Ganancia realizada': null, 'Margen realizado': null, 'Compras y ventas por mes': null, 'Dinero de los próximos 90 días': '¿cómo está la caja?', 'Estado del servicio por tipo': null, 'Datos completos': null, 'Tipo de cliente': '¿qué tipo de cliente tengo?', 'Dónde están': 'clientes por país', 'Lo que pagan': 'clientes que más pagan',
  '¿Ingresos y costo por plan?': null, '¿Las ventas aceleran o frenan?': null, '¿Cómo se vería el ingreso mes a mes?': null, 'Ritmo del recurrente': '¿cuál es mi ingreso recurrente?', 'Valor en riesgo': null, 'Clientes por segmento de valor': null, 'Pago mensual por cliente': '¿cuánto vale un cliente?', 'Meses que dura un cliente': '¿cuánto vale un cliente?', '¿Cuánto ha pagado cada cliente?': 'clientes que más pagan', 'Ingreso por pantalla': '¿cuánto deja cada pantalla al mes?', 'Proyección a un año (ARR)': '¿cuál es mi ingreso recurrente?', '¿Qué plan sostiene el ingreso recurrente?': '¿qué planes traen el ingreso?',
};
const PORTITULO = new Map([...PROPIAS.flatMap(([f, ts]) => ts.map(t => [limpio(t), f])), ...Object.entries(OTRAS).map(([t, q]) => [limpio(t), q])]);

// Lo mismo, dicho con las palabras que otra consulta entiende
const reescribir = (texto) => { const x = PORTITULO.get(limpio(texto)); return typeof x === 'string' ? x : texto; };

const conFecha = (t) => periodoDe(t.replace(/\b(por|cada|segun el|en que) (mes(es)?|anos?)\b/g, ' ')).dicho;
function propia(texto) {
  const t = limpio(texto), f = PORTITULO.get(t);
  if (typeof f === 'function') return f;
  // Con fecha u otro filtro, mejor la consulta que sí los aplica
  return conFecha(t) ? null : PROPIAS.find(([, , re]) => re?.test(t))?.[0] || null;
}
// Está escrito en una página, pero Chiki no lo calcula: dice dónde verlo
const soloPantalla = (texto) => (PORTITULO.get(limpio(texto)) === null ? seccionLlamada(texto) : null);
const deLaPagina = (texto, ruta) => (propia(texto) ? 'seccion' : pideMapa(texto, ruta) || soloPantalla(texto) ? 'mapa'
  // "ingresos por plan en noviembre": la que sí separa por fecha
  : /\b(ingresos?|recaudo|plata) (de |por )?(cada |por )?plan(es)?\b/.test(limpio(texto)) && conFecha(limpio(texto)) ? 'planes_vendidos' : null);

const consultasPaginas = {
  seccion: async (texto) => (propia(texto) || ingresosPlan)(),
  mapa: async (texto, { ruta } = {}) => { const s = soloPantalla(texto); return s ? enPantalla(s) : responderMapa(texto, { ruta }); },
};

const esTitulo = (texto) => PORTITULO.has(limpio(texto));

module.exports = { consultasPaginas, deLaPagina, esTitulo, reescribir, PORTITULO };
