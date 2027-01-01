// Lo que pide el tablero de un negocio de IPTV y otra consulta no contestaba:
// ventas día por día, fallas por equipo y por dónde estuvo el problema, casos
// resueltos, quiénes se van según un dato, el embudo paso a paso, las metas que no
// son de plata, por qué cambió el ingreso según lo que se elija, clientes que
// repiten, recuperados y qué descuento trae más clientes de vuelta. Cada una usa
// el mismo servicio que su página.
const { analisisPagos, familiaPlan, porDia } = require('../services/analisisPagos');
const { arbolIngresos } = require('../services/arbolIngresos');
const { bajasConVentas } = require('../services/analisisBajas');
const { factoresBaja } = require('../services/factoresBaja');
const { fallasCuenta } = require('../services/fallasCuenta');
const { porEquipo, contar, SIN_EQUIPO, POCOS } = require('../services/fallasEquipo');
const { planFinanciero } = require('../services/planFinanciero');
const { retencionBajas } = require('../services/retencionBajas');
const { Venta, TablaCliente } = require('../models');
const { GRUPOS_FALLA } = require('../utils/catalogoFallas');
const { nombrador } = require('../utils/lugares');
const { esPago } = require('../utils/ingresos');
const { enCache } = require('../utils/cacheDashboard');
const { todayStr } = require('../utils/dateUtils');
const { periodoDe, mesesHastaHoy, enPeriodo, planDe, nombreMes } = require('./entidades');
const { columnas, conBarras, avance } = require('./graficos');
const { MESES, cop, plano, recortar } = require('./texto');

const n = (k, uno, varios) => `${k} ${k === 1 ? uno : varios}`;
const pct = (v) => (v == null ? 'sin datos' : `${String(Math.round(v * 10) / 10).replace('.', ',')}%`);
const fila = (titulo, detalle) => ({ titulo, detalle });
const suma = (l, f) => l.reduce((s, x) => s + (Number(f(x)) || 0), 0);
const ir = (texto, a) => [{ texto: `Abrir ${texto}`, a }];
const mayus = (t) => t[0].toUpperCase() + t.slice(1);
const minus = (t) => t[0].toLowerCase() + t.slice(1);
const SEMANA = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const diaCorto = (f) => `${Number(f.slice(8))} ${MESES[Number(f.slice(5, 7)) - 1].slice(0, 3)}`;
const conSemana = (f) => `${SEMANA[new Date(`${f}T12:00:00`).getDay()]} ${diaCorto(f)}`;
const conSemanaLarga = (f) => new Date(`${f}T12:00:00`).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '');
const cuandoEs = (p) => (p.tipo === 'dias' && !/^l[oa]s? /.test(p.nombre) ? p.nombre : `en ${p.nombre}`);

// ── Ventas por día (Análisis de Pagos → Por fecha) ──
const MAX_DIAS = 92;
async function ventasDia(texto) {
  const t = plano(texto), dicho = periodoDe(t.replace(/\b(por|cada|de cada|al) dias?\b|\bdia (por|a) dia\b/g, ' ')), hoy = todayStr(), plan = planDe(texto), enlaces = ir('Análisis de Pagos', '/admin/analisis-pagos?vista=meses');
  const pagos = await enCache('asistente-ventas-dia', async () => (await Venta.findAll({ attributes: ['fecha', 'precioVenta', 'tipoPlan'], raw: true })).filter(v => v.fecha && esPago(v)).map(v => ({ fecha: String(v.fecha).slice(0, 10), monto: Number(v.precioVenta) || 0, plan: familiaPlan(v.tipoPlan) })));
  const p = dicho.dicho ? dicho : { ...periodoDe('ultimos 30 dias'), nombre: 'los últimos 30 días' };
  // De qué día a qué día va el período, sin pasar de hoy
  const posibles = pagos.filter(x => x.fecha <= hoy && enPeriodo(p, x.fecha)), limites = [];
  for (let f = new Date(`${hoy}T12:00:00`), k = 0; k < 800; k++, f.setDate(f.getDate() - 1)) { const d = f.toLocaleDateString('en-CA'); if (enPeriodo(p, d)) limites.push(d); else if (limites.length) break; }
  if (!limites.length) return { texto: `No tengo días para mostrar ${cuandoEs(p)}.`, enlaces };
  if (limites.length > MAX_DIAS) return { texto: `${mayus(p.nombre)} son ${limites.length} días: son muchos para verlos uno por uno. Pídeme un mes, o las ventas por mes.`, enlaces, sugerencias: ['Ventas por día de este mes', 'Ventas por mes'] };
  const { dias } = porDia(posibles.filter(x => !plan || x.plan === plan), limites.at(-1), limites[0]), total = suma(dias, d => d.ingresos), con = dias.filter(d => d.ventas), cual = plan ? ` del plan ${plan}` : '';
  if (!con.length) return { texto: `No hay pagos de licencias${cual} ${cuandoEs(p)}.`, enlaces };
  const mejor = con.reduce((a, d) => (d.ingresos > a.ingresos ? d : a));
  return {
    texto: `${mayus(cuandoEs(p))} entraron ${cop(total)} por licencias${cual}, ${cop(Math.round(total / dias.length))} al día en promedio. El mejor día fue el ${conSemanaLarga(mejor.fecha)}, con ${cop(mejor.ingresos)}.${con.length < dias.length ? ` Hubo ${n(dias.length - con.length, 'día', 'días')} sin pagos.` : ''}`,
    grafico: columnas(dias.map(d => ({ nombre: String(Number(d.fecha.slice(8))), titulo: conSemana(d.fecha), valor: d.ingresos, marcado: d.fecha === mejor.fecha, parcial: d.fecha === hoy }))),
    ...recortar([...con].reverse().map(d => fila(conSemana(d.fecha), `${cop(d.ingresos)} · ${n(d.ventas, 'pago', 'pagos')}`))), enlaces, sugerencias: ['¿Qué día de la semana entra más plata?', 'Ventas por mes'],
  };
}

// ── Fallas (Fallas y Soporte → Registros y análisis) ──
const FALLAS = ir('Fallas y Soporte', '/admin/fallas?vista=registros');
async function fallasDe(texto) {
  const dicho = periodoDe(texto), p = dicho.dicho ? dicho : { ...mesesHastaHoy(), nombre: 'los últimos 12 meses' }, d = await fallasCuenta();
  return { ...d, l: d.fallas.filter(f => enPeriodo(p, f.fecha)), cuando: cuandoEs(p) };
}
async function fallasEquipo(texto) {
  const { l, pantallas, cuando } = await fallasDe(texto), g = porEquipo(l, pantallas), conocidos = g.filter(x => x.nombre !== SIN_EQUIPO), comparables = conocidos.filter(x => x.clientes >= POCOS);
  if (!conocidos.length) return { texto: `${g.length ? `Las fallas que reportaron los clientes ${cuando} son de personas sin equipo anotado` : `Ningún cliente reportó fallas ${cuando}`}, así que no puedo comparar equipos.`, enlaces: FALLAS };
  const a = comparables[0], igual = comparables.filter(x => x.pct === a.pct).length > 1;
  const lectura = comparables.length < 2 ? `El equipo con más reportes es ${[...conocidos].sort((x, y) => y.reportes - x.reportes)[0].nombre}, pero aún no hay dos equipos con ${POCOS} clientes o más para compararlos bien.`
    : igual ? `Ningún equipo falla más que los demás: el ${pct(a.pct)} de sus clientes reportó algo.`
      : `El equipo que más falla es ${a.nombre}: lo reportaron ${a.conFalla} de sus ${a.clientes} clientes, el ${pct(a.pct)}. Lo más común: ${minus(a.tipoFrecuente)}.`;
  return {
    texto: `${mayus(cuando)}: ${minus(lectura)}`.replace(/: el equipo/, ', el equipo').replace(/: ningún/, ', ningún'),
    filas: g.map(x => fila(x.nombre, `${n(x.reportes, 'reporte', 'reportes')}${x.clientes ? ` · ${x.conFalla} de ${n(x.clientes, 'cliente', 'clientes')} (${pct(x.pct)})` : ''}${x.clientes < POCOS && x.nombre !== SIN_EQUIPO ? ' · muy pocos para comparar' : ''}`)),
    nota: 'Solo cuenta lo que reportó un cliente, no las caídas de toda la cuenta. El porcentaje es sobre los clientes que hoy usan ese equipo.', enlaces: FALLAS, sugerencias: ['¿Dónde estuvo el problema de las fallas?', '¿Se van más los que tienen Fire TV?'],
  };
}
// Lo que se ve cuando falla la aplicación, aunque todavía no se sepa la causa
const DE_APP = new Set(GRUPOS_FALLA.filter(g => ['Aplicación', 'Errores de FlujoTV'].includes(g.grupo)).flatMap(g => g.tipos));
async function fallasLugar(texto) {
  const t = plano(texto), { l, cuando } = await fallasDe(texto), g = contar(l, 'lugar', 'Sin causa anotada'), sin = g.find(x => x.nombre === 'Sin causa anotada')?.reportes || 0, con = l.length - sin;
  if (!l.length) return { texto: `No hay fallas registradas ${cuando}.`, enlaces: FALLAS };
  if (!con) return { texto: `${l.length === 1 ? `La falla registrada ${cuando} no tiene` : `Ninguna de las ${l.length} fallas ${cuando} tiene`} causa anotada, así que no sé dónde estuvo el problema. Anótala al cerrarlas.`, enlaces: FALLAS };
  const pide = /\b(servidor(es)?|proveedor(es)?)\b/.test(t) ? 'Proveedor o servidor' : /\b(aplicacion(es)?|app|apps|flujo ?tv)\b/.test(t) ? 'La aplicación' : /\binternet\b/.test(t) ? 'Internet del cliente' : /\b(amazon|operador)\b/.test(t) ? 'Amazon o el operador' : null;
  const sintoma = pide === 'La aplicación' ? l.filter(f => DE_APP.has(f.tipo)).length : 0;
  const suyo = pide && (g.find(x => x.nombre === pide)?.reportes || 0), primero = g.find(x => x.nombre !== 'Sin causa anotada');
  return {
    texto: `${pide ? `${suyo ? `${suyo} de ${n(con, 'falla', 'fallas')} con causa anotada ${suyo === 1 ? 'fue' : 'fueron'}` : `De ${n(con, 'falla', 'fallas')} con causa anotada, ninguna fue`} por ${minus(pide)}, ${cuando}.` : `${mayus(cuando)}, donde más estuvo el problema fue: ${minus(primero.nombre)}, con ${primero.reportes} de ${con} fallas con causa anotada.`}${sin ? ` ${sin === 1 ? 'Otra no tiene' : `Otras ${sin} no tienen`} causa: anótala al cerrarlas.` : ''}${sintoma ? ` Por lo que se vio en la pantalla, ${sintoma} ${sintoma === 1 ? 'fue' : 'fueron'} de la aplicación.` : ''}`,
    filas: conBarras(g.map(x => fila(x.nombre, `${n(x.reportes, 'falla', 'fallas')} · ${pct((x.reportes / l.length) * 100)}`)), g.map(x => x.reportes)), enlaces: FALLAS, sugerencias: ['¿Qué causa se repite más en las fallas?', '¿Qué equipo falla más?'],
  };
}
async function fallasResueltas(texto) {
  const { l, cuando } = await fallasDe(texto), r = l.filter(f => f.solucionada), abiertas = l.length - r.length;
  if (!l.length) return { texto: `No hay fallas registradas ${cuando}.`, enlaces: FALLAS };
  const d = r.length ? suma(r, f => (Date.parse(f.solucionada) - Date.parse(f.fecha)) / 864e5) / r.length : null;
  return {
    texto: `${mayus(cuando)} se reportaron ${n(l.length, 'falla', 'fallas')}: ${n(r.length, 'resuelta', 'resueltas')} y ${n(abiertas, 'pendiente', 'pendientes')}.${d == null ? '' : d < 0.05 ? ' Se arreglaron el mismo día.' : ` Arreglarlas tomó en promedio ${String(Math.round(d * 10) / 10).replace('.', ',')} ${Math.round(d * 10) === 10 ? 'día' : 'días'}.`}`,
    avance: l.length ? { parte: Math.round((r.length / l.length) * 1000) / 1000, meta: `${l.length} reportadas`, falta: abiertas ? String(abiertas) : null } : undefined,
    filas: [fila('Resueltas', `${r.length} · ${pct((r.length / l.length) * 100)}`), fila('Pendientes', `${abiertas} · ${pct((abiertas / l.length) * 100)}`)], enlaces: FALLAS, sugerencias: abiertas ? ['¿Qué fallas hay abiertas?', '¿Qué causa se repite más en las fallas?'] : ['¿Qué causa se repite más en las fallas?'],
  };
}

// ── Quiénes se van, según un dato (Análisis Retención → Por qué se van) ──
const FACTORES = [
  ['pago', /\b(pagan?|paga|pagar) (mas )?(tarde|a tiempo|puntual\w*|atrasad\w*)\b|\b(puntual\w*|impuntual\w*|forma de pagar|como pagan?)\b/], ['fallas', /\bfall(a|as|an|aron|o)\b|\bproblemas? (de|con) (la )?senal\b/],
  ['compro', /\b(me )?(compran?|compraron|compro)\b/], ['equipo', /\b(equipos?|dispositivos?|aparatos?|fire ?(tv|stick)?|onn|tv ?box|xiaomi|smart)\b/],
  ['antiguedad', /\b(nuev[oa]s?|antigu\w*|viej[oa]s?|llevan (mas|menos|poco|mucho))\b/], ['pantallas', /\bpantallas?\b/], ['canal', /\b(canal(es)?|referid[oa]s?|recomendad[oa]s?|como (me )?(llegan?|llegaron|conoci\w*))\b/],
  ['pais', /\b(pais(es)?|colombian[oa]s?|hondure\w*|extranjer[oa]s?|(gente|clientes|los) de (colombia|honduras|ecuador|venezuela|panama|mexico|espana|estados unidos))\b/], ['tipo', /\btipos? de clientes?\b|\b(empresas?|individual(es)?|familias?)\b/], ['plan', /\b(plan(es)?|mensual(es)?|trimestral(es)?|semestral(es)?|anual(es)?)\b/],
];
const SE_VAN = /\bse (me )?(van?|vayan|fueron|retiran?|pierden|quedan?) (mas|menos)\b|\b(influyen?|influencia|afectan?|importa|tiene que ver|pesan?|hace que)\b.*\b(bajas?|cancel\w*|abandon\w*|se (me )?(van|vayan|fueron)|retencion|irse)\b|\b(cancelan|abandonan|se retiran) (mas|menos)\b/;
// "¿qué plan se va más?" cuenta bajas por plan (consultasRegistro.js), no compara grupos
const factorDe = (t) => (SE_VAN.test(t) && !/^(y )?(que|cual|cuales) plan(es)? /.test(t) ? FACTORES.find(([, re]) => re.test(t))?.[0] : null);
async function factor(texto) {
  const d = await factoresBaja(), clave = factorDe(plano(texto)), enlaces = ir('Por qué se van', '/admin/retencion?vista=factores'), f = d.factores.find(x => x.clave === clave);
  const NOMBRE = { plan: 'el plan', antiguedad: 'la antigüedad', pago: 'cómo pagan', fallas: 'las fallas', equipo: 'el equipo', compro: 'la compra del equipo', canal: 'cómo llegaron', tipo: 'el tipo de cliente', pantallas: 'las pantallas', pais: 'el país' };
  if (!f) return { texto: `Por ${NOMBRE[clave]} todavía no puedo comparar quiénes se van más: falta el dato o casi todos son del mismo grupo.`, enlaces, sugerencias: ['¿Quiénes se van más?'] };
  const alto = f.grupos.find(g => g.clara && g.dif > 0), bajo = f.grupos.find(g => g.clara && g.dif < 0), g = alto || bajo;
  return {
    texto: `${g ? `Sí hay diferencia según ${NOMBRE[clave]}: se van ${alto ? 'más' : 'menos'} en «${g.nombre}», ${g.seFueron} de ${g.clientes} (${pct(g.pct)}), contra ${pct(f.promedio)} en promedio. Van juntos, pero eso no prueba que sea la causa.` : `Según ${NOMBRE[clave]} no hay una diferencia clara: lo que se ve puede ser casualidad. En promedio se fue el ${pct(f.promedio)}.`}`,
    filas: conBarras(f.grupos.map(x => fila(x.nombre, `${pct(x.pct)} · se fueron ${x.seFueron} de ${x.clientes}${x.clara ? '' : ' · puede ser casualidad'}`)), f.grupos.map(x => x.pct)),
    nota: ['Clientes con servicio en los últimos 12 meses, en grupos de 5 o más.', f.nota].filter(Boolean).join(' '), enlaces, sugerencias: ['¿Quiénes se van más?', '¿En qué renovación se pierden?'],
  };
}
async function renovacionPaso(texto) {
  const t = plano(texto), { embudo: e } = await factoresBaja(), k = /\b(segunda|2a?|dos)\b/.test(t) ? 2 : /\b(tercera|3a?|tres)\b/.test(t) ? 3 : 1, p = e.pasos[k - 1], enlaces = ir('Por qué se van', '/admin/retencion?vista=factores'), cual = ['primera', 'segunda', 'tercera'][k - 1], tocaba = p.renovaron + p.noVolvieron;
  if (!tocaba) return { texto: `A nadie le ha tocado todavía la ${cual} renovación.`, enlaces };
  return {
    texto: `La ${cual} renovación la hicieron ${p.renovaron} de ${n(tocaba, 'cliente', 'clientes')} a quienes ya les tocaba, el ${pct(p.pct)}. ${p.noVolvieron ? `${p.noVolvieron} no ${p.noVolvieron === 1 ? 'volvió' : 'volvieron'}` : 'Todos volvieron'}${p.pendientes ? ` y a ${p.pendientes} aún no les toca` : ''}.${tocaba < 5 ? ' Son pocos casos: tómalo como una pista.' : ''}`,
    filas: e.pasos.map(x => fila(`${x.renovacion}.ª renovación`, `${pct(x.pct)} · ${x.renovaron} renovaron · ${x.noVolvieron} no volvieron`)), enlaces, sugerencias: ['¿En qué renovación se pierden?', '¿Quiénes se van más?'],
  };
}

// ── Metas que no son de plata (Gastos y Metas) ──
const META = { renovaciones: ['renovación', 'renovaciones'], recuperados: ['cliente recuperado', 'clientes recuperados'], activaciones: ['cliente nuevo', 'clientes nuevos'] };
const metaDe = (t) => (/\bmetas?\b/.test(t) && !/\bcomo (se )?(pongo|pone|cambio|creo|registro|hago|defino)\b/.test(t) ? (/\brenov\w*\b/.test(t) ? 'renovaciones' : /\brecuper\w*|\bvolv\w*|\bregres\w*/.test(t) ? 'recuperados' : /\b(activaciones|clientes? nuevos?|nuevos clientes)\b/.test(t) ? 'activaciones' : null) : null);
async function meta(texto) {
  const cual = metaDe(plano(texto)) || 'renovaciones', [uno, varios] = META[cual], { actual: a, meta: m, referencia: r } = await enCache('plan-financiero', () => planFinanciero()), lleva = a[cual] || 0, de = m?.[cual] || 0, enlaces = ir('Gastos y Metas', '/admin/gastos-y-metas'), prom = r[`${cual}3`];
  if (!de) return { texto: `Este mes no tiene meta de ${varios}. Llevas ${lleva}${prom ? ` y el promedio de los últimos 3 meses es ${prom}` : ''}.`, enlaces, sugerencias: ['¿Cómo pongo la meta del mes?'] };
  const falta = de - lleva;
  return {
    texto: falta <= 0 ? `Meta cumplida: llevas ${n(lleva, uno, varios)} de ${de}.` : `Llevas ${lleva} de ${n(de, uno, varios)} (${pct((lleva / de) * 100)}). ${falta === 1 ? 'Falta 1' : `Faltan ${falta}`} y ${a.diasRestantes === 1 ? 'queda 1 día' : `quedan ${a.diasRestantes} días`}, contando hoy.`,
    avance: { ...avance(lleva, de), meta: String(de), falta: falta > 0 ? String(falta) : null }, filas: prom ? [fila('Promedio de los últimos 3 meses', String(prom))] : [], enlaces, sugerencias: ['¿Cómo va la meta del mes?'],
  };
}

// ── Por qué cambió el ingreso, según lo que se elija (Análisis Financiero) ──
const DIM = [['pais', /\bpais(es)?\b/, 'por país'], ['ciudad', /\bciudad(es)?\b/, 'por ciudad'], ['medio', /\bmedios?( de pago)?\b/, 'por medio de pago'], ['cliente', /\btipos? de clientes?\b/, 'por tipo de cliente'], ['canal', /\b(canal(es)?|como llega\w*)\b/, 'según cómo llegaron'], ['persona', /\b(que|cual(es)?|cada|por) clientes?\b/, 'por cliente'], ['pago', /\b(tipos? de pago|renovaciones|activaciones|clientes nuevos)\b/, 'por tipo de pago'], ['plan', /\bplan(es)?\b/, 'por plan']];
const CAMBIO = /\b(por que|a que se debe|que hizo que|que|cual(es)?|quien(es)?)\b.*\b(cambi\w*|subi\w*|baj(o|aron|ando)\b|cay\w*|crec\w*|aument\w*|disminuy\w*|hizo (subir|bajar|cambiar|caer))|\bcambio (de|del|en) (el |los )?ingresos?\b/, DINERO = /\b(ingresos?|ventas?|recaudo|plata|facturacion|facturado|entradas?)\b/;
const cambioDe = (t) => (CAMBIO.test(t) && DINERO.test(t) ? DIM.find(([, re]) => re.test(t)) : null);
async function cambioIngreso(texto) {
  const t = plano(texto), [clave, , como] = cambioDe(t) || DIM.at(-1), periodo = /\b(mes pasado|ultimo mes (completo|cerrado)|mes anterior)\b/.test(t) ? 'cerrado' : /\b(este mes|mes actual|en el mes)\b/.test(t) ? 'mes' : /\b(tres|3) meses\b|\btrimestre\b/.test(t) ? 'tres' : 'doce', contra = /\bano (pasado|anterior)\b/.test(t) ? 'anio' : 'anterior';
  const d = await arbolIngresos({ periodo, contra, camino: [] }), x = d.niveles[0], g = d.dimensiones.find(y => y.clave === clave), enlaces = ir('Por qué cambió', '/admin/analisis-financiero?vista=cambio');
  const que = { mes: `el ingreso de ${nombreMes(d.rangos.ahora.hasta)}, hasta hoy,`, cerrado: `el ingreso de ${nombreMes(d.rangos.ahora.hasta)}`, tres: 'el ingreso de los últimos 3 meses', doce: 'el ingreso de los últimos 12 meses' }[periodo], frente = contra === 'anio' ? 'hace un año' : { mes: 'el mes anterior al mismo día', cerrado: 'el mes anterior', tres: 'los 3 meses anteriores', doce: 'los 12 anteriores' }[periodo];
  if (!x.antes && !x.ahora) return { texto: `No hay ingresos para comparar ${que.replace('el ingreso de ', 'en ').replace(/,$/, '')}.`, enlaces };
  const m = g.grupos.find(y => Math.sign(y.cambio) === Math.sign(x.cambio)), signo = (v) => `${v > 0 ? '+' : v < 0 ? '-' : ''}${cop(Math.abs(v))}`;
  return {
    texto: `${x.cambio ? `${mayus(que)} ${x.cambio > 0 ? 'subió' : 'bajó'} ${cop(Math.abs(x.cambio))} frente a ${frente}: de ${cop(x.antes)} a ${cop(x.ahora)}.` : `${mayus(que)} quedó igual que ${frente}: ${cop(x.ahora)}.`}${m && x.cambio ? ` Mirado ${como}, lo que más pesó fue ${m.valor}, con ${signo(m.cambio)}.` : ''}`,
    ...recortar([...g.grupos.map(y => fila(y.valor, `${signo(y.cambio)} · de ${cop(y.antes)} a ${cop(y.ahora)}`)), ...(g.resto ? [fila(`Los demás (${g.resto.grupos})`, `${signo(g.resto.cambio)} · de ${cop(g.resto.antes)} a ${cop(g.resto.ahora)}`)] : [])]), enlaces,
    sugerencias: DIM.filter(([k]) => k !== clave && ['pais', 'plan', 'medio'].includes(k)).slice(0, 2).map(([, , c]) => `¿Por qué cambió el ingreso ${c}?`),
  };
}

// ── Clientes que repiten, recuperados y ofertas ──
async function repiten() {
  const c = (await analisisPagos({})).resumen.clientes, enlaces = ir('Análisis de Pagos', '/admin/analisis-pagos');
  if (!c.pagaron) return { texto: 'No hay pagos de clientes en los últimos 12 meses.', enlaces };
  return { texto: `${c.recurrentes} de ${n(c.pagaron, 'cliente que pagó', 'clientes que pagaron')} en los últimos 12 meses ${c.recurrentes === 1 ? 'es recurrente: pagó' : 'son recurrentes: pagaron'} dos veces o más. Es el ${pct(c.pctRecurrentes)}.`, filas: [fila('Pagaron dos veces o más', String(c.recurrentes)), fila('Pagaron una sola vez', String(c.pagaron - c.recurrentes))], enlaces, sugerencias: ['¿Quiénes son mis mejores clientes?', '¿En qué renovación se pierden?'] };
}
async function recuperados(texto) {
  const dicho = periodoDe(texto), p = dicho.dicho ? dicho : { ...mesesHastaHoy(), nombre: 'los últimos 12 meses' }, enlaces = ir('Análisis de Bajas', '/admin/analisis-bajas');
  // Quien volvió a pagar después de darse de baja, con las reglas de Análisis de Bajas
  const l = (await bajasConVentas()).filter(b => b.fechaRegreso && b.categoria !== 'cambio_cuenta' && enPeriodo(p, b.fechaRegreso)).sort((a, b) => b.fechaRegreso.localeCompare(a.fechaRegreso));
  const vistos = new Set(), suyos = l.filter(b => { const k = b.customerId || b.idBaja; return !vistos.has(k) && vistos.add(k); });
  if (!suyos.length) return { texto: `Ningún cliente que se había ido volvió ${cuandoEs(p)}.`, enlaces, sugerencias: ['¿A quién puedo recuperar?'] };
  return { texto: `${n(suyos.length, 'cliente que se había ido volvió', 'clientes que se habían ido volvieron')} a pagar ${cuandoEs(p)}.`, ...recortar(suyos.map(b => ({ titulo: b.nombre || b.nickname || 'Sin nombre', detalle: `Volvió el ${diaCorto(b.fechaRegreso)} de ${b.fechaRegreso.slice(0, 4)}`, a: b.customerId ? `/admin/clients/${encodeURIComponent(String(b.customerId).trim())}` : undefined }))), enlaces, sugerencias: ['¿Funcionan las ofertas de regreso?', '¿A quién puedo recuperar?'] };
}
async function ofertasSirven() {
  const { resumenOfertas: r } = await enCache('asistente-regreso', () => retencionBajas()), enlaces = ir('Plan de retención', '/admin/analisis-bajas');
  if (!r?.clientes) return { texto: 'Aún no has registrado ofertas de regreso, así que no puedo decir si sirven. Cada oferta que envíes desde el Plan de retención queda guardada.', enlaces, sugerencias: ['¿A quién puedo recuperar?'] };
  const nombre = (d) => (d == null ? 'Sin dato del descuento' : d === 0 ? 'Sin descuento' : `${d}% de descuento`), con = r.porDescuento.filter(d => d.descuento != null && d.clientes >= 5), mejor = con.length > 1 ? con.reduce((a, d) => (d.pct > a.pct ? d : a)) : null;
  return {
    texto: `Volvieron ${r.volvieron} de ${n(r.clientes, 'cliente', 'clientes')} con oferta, el ${pct(r.pct)}${r.valor ? `, y dejaron ${cop(r.valor)} en su primer pago` : ''}. ${mejor ? `Lo que mejor ha funcionado: ${minus(nombre(mejor.descuento))}, con ${mejor.volvieron} de ${mejor.clientes}.` : 'Aún son pocas ofertas para saber qué descuento funciona mejor.'}`,
    filas: r.porDescuento.map(d => fila(nombre(d.descuento), `${d.volvieron} de ${d.clientes} volvieron · ${pct(d.pct)}`)), enlaces, sugerencias: ['¿A quién puedo recuperar?', '¿Cuántos clientes recuperé este año?'],
  };
}
// "¿cuánto entra de Honduras?": solo ese país, o decir que no hay clientes de allá
const PAISES = ['Colombia', 'Honduras', 'Ecuador', 'Venezuela', 'Panamá', 'México', 'Perú', 'Chile', 'Argentina', 'España', 'Estados Unidos', 'Guatemala', 'Costa Rica', 'Nicaragua', 'El Salvador', 'Bolivia', 'Uruguay', 'Paraguay', 'Brasil', 'Canadá', 'República Dominicana', 'Puerto Rico'];
const paisDe = (t) => PAISES.find(p => new RegExp(`\\b${plano(p)}\\b`).test(t));
async function ingresosPais(texto) {
  const pais = paisDe(plano(texto)), dicho = periodoDe(texto), p = dicho.dicho ? dicho : { ...mesesHastaHoy(), nombre: 'los últimos 12 meses' }, plan = planDe(texto), enlaces = ir('Análisis de Pagos', '/admin/analisis-pagos?vista=clientes');
  const [ventas, fichas] = await enCache('asistente-pagos-pais', () => Promise.all([Venta.findAll({ attributes: ['customerId', 'fecha', 'precioVenta', 'tipoPlan', 'tipoPago'], raw: true }), TablaCliente.findAll({ attributes: ['customerId', 'pais'], raw: true })]));
  const nombre = nombrador(fichas.map(f => f.pais)), suyos = new Set(fichas.filter(f => plano(nombre(f.pais)) === plano(pais)).map(f => String(f.customerId).trim()));
  if (!suyos.size) return { texto: `No hay clientes con ${pais} en su ficha.`, enlaces, sugerencias: ['Ingresos por país', 'Clientes por país'] };
  const todos = ventas.filter(v => v.fecha && esPago(v) && String(v.fecha).slice(0, 10) <= todayStr() && enPeriodo(p, String(v.fecha).slice(0, 10)) && (!plan || familiaPlan(v.tipoPlan) === plan)), l = todos.filter(v => suyos.has(String(v.customerId ?? '').trim())), total = suma(l, v => v.precioVenta), cual = plan ? ` del plan ${plan}` : '';
  if (!l.length) return { texto: `No hay pagos de licencias${cual} de clientes de ${pais} ${cuandoEs(p)}.`, enlaces };
  return { texto: `De ${pais} entraron ${cop(Math.round(total))} por licencias${cual} ${cuandoEs(p)}: ${n(l.length, 'pago', 'pagos')} de ${n(new Set(l.map(v => v.customerId)).size, 'cliente', 'clientes')}. Es el ${pct((total / suma(todos, v => v.precioVenta)) * 100)} de lo que entró.`, enlaces, sugerencias: ['Ingresos por país', '¿Por qué cambió el ingreso por país?'] };
}
const vendedor = async () => ({ texto: 'No puedo separar las ventas por vendedor: los pagos no guardan quién vendió. Sí te digo cuánto entra por plan, país, medio de pago, tipo de cliente o cómo llegó cada uno.', enlaces: ir('Pagos', '/admin/payments'), sugerencias: ['¿Por qué cambió el ingreso por país?', 'Ingresos por plan'] });

// Qué consulta de este archivo pide el mensaje; null si ninguna
function panelDe(t) {
  const dice = (re) => re.test(t), falla = dice(/\b(fallas?|fallan|fallaron|problemas?|incidencias?|incidentes?|reportes?|danos?|casos?|reclamos?)\b/);
  if (dice(/\b(vendedor(es|a|as)?|asesor(es|a|as)?)\b/) || dice(/^(quien|quienes) (me )?vend(e|en|io|ieron) mas$/)) return 'vendedor';
  if (metaDe(t)) return 'meta';
  if (paisDe(t) && dice(/\b(ingresos?|ventas|vend\w*|recaudo|plata|entro|entra|entraron|deja|dejan|pagan|pagaron|factur\w*)\b/) && !dice(/\b(hora|clima|tiempo|quien(es)?|equipos?|por que|ciudad(es)?)\b/)) return 'ingresos_pais';
  if (dice(/\b(ofertas?|descuentos?|promocion(es)?)\b/) && dice(/\b(sirv\w*|funcion\w*|efectiv\w*|resultados?|mejor|dan? resultado|traen?)\b/) && (dice(/\bofertas?\b/) || dice(/\b(regreso|volver|vuelvan|recuper\w*|funciona mejor|trae mas)\b/))) return 'ofertas_sirven';
  if (dice(/\bclientes? recuperados\b|\bcuantos (clientes )?(he |hemos )?(recupere|recuperado|recuperamos|recuperaron)\b|\brecuperados (este|en|del|por)\b/)) return 'recuperados';
  if (dice(/\b(vale la pena|sirve de algo|conviene)\b.*\b(descuentos?|ofertas?)\b.*\b(vuelv\w*|regres\w*|volver)\b/)) return 'ofertas_sirven';
  if (dice(/^(y )?(quien(es)?|que clientes|cuantos( clientes)?) (volvieron|regresaron)\b/) && periodoDe(t).dicho) return 'recuperados';
  if (factorDe(t)) return 'factor';
  if (dice(/\b(hacen?|hicieron|llegan? a|pasan?|hizo|renuevan?|renovaron) (en |por |a )?(la |una )?(primera|segunda|tercera) (vez|renovacion)\b|\b(primera|segunda|tercera) renovacion\b/)) return 'renovacion_paso';
  if (cambioDe(t) && !dice(/\b(cliente|plan) mas\b|\bno\b/)) return 'cambio_ingreso';
  if (dice(/\bclientes? (recurrentes|fieles|que (repiten|pagan seguido|vuelven a pagar|pagan siempre))\b|\b(cuantos|quienes|que) (clientes )?(repiten|son (recurrentes|fieles))\b/)) return 'repiten';
  if (dice(/\b(equipos?|dispositivos?|aparatos?|fire ?tv|tv ?box|onn|xiaomi)\b.*\b(fallan?|se danan?|(sale|salen|es|son) mas malos?|da|dan)\b.*\b(mas|malos?)\b/) && (falla || dice(/\b(danan?|malos?)\b/))) return 'fallas_equipo';
  if (falla) {
    if (dice(/\b(equipos?|dispositivos?|aparatos?)\b/) && dice(/\b(por|cada|segun|que|cual|cuales|en que)\b/) && !dice(/\bgarantia\b/)) return 'fallas_equipo';
    if (dice(/\b(resuelt[oa]s?|solucionad[oa]s?|arreglad[oa]s?|cerrad[oa]s?)\b/) && dice(/\b(pendientes?|abiert[oa]s?|sin (arreglar|resolver|solucionar)|cuant[oa]s?)\b/)) return 'fallas_resueltas';
    if (dice(/\bculpa\b/) && dice(/\bfallas?\b/)) return 'fallas_lugar';
    if (dice(/\b(por|del?|segun|cada|son|culpa|fueron|fue) (la |el |los |las |cada |un |nuestro )?(servidor(es)?|proveedor(es)?|aplicacion(es)?|app|apps|operador|internet|amazon)\b|\bdonde (estuvo|estan?|esta) (el|los) problemas?\b/) && dice(/\b(cuant[oa]s?|por|segun|donde|incidencias?|fallas|problemas)\b/)) return 'fallas_lugar';
  }
  if (dice(/\b(tiempo|promedio|demora) .*\b(resolucion|en (arreglar|resolver|solucionar))\b/)) return 'fallas_detalle';
  if (dice(/\b(ventas?|vend\w*|ingresos?|recaudo|plata|entro|entra|entradas?|pagos?|factur\w*)\b/) && dice(/\b(por|cada) dia\b|\bdia (por|a) dia\b|\b(ventas?|ingresos?|pagos?|recaudo) diari[oa]s?\b/) && !dice(/\b(promedio|semana (pasad|anterior)|dias? de la semana|que dia|equipos?|en promedio)\b/)) return 'ventas_dia';
  return null;
}

const consultasPaneles = { ventas_dia: ventasDia, fallas_equipo: fallasEquipo, fallas_lugar: fallasLugar, fallas_resueltas: fallasResueltas, factor, renovacion_paso: renovacionPaso, meta, cambio_ingreso: cambioIngreso, repiten, recuperados, ofertas_sirven: ofertasSirven, ingresos_pais: ingresosPais, vendedor };
module.exports = { consultasPaneles, panelDe };
