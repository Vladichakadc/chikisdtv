// "gráfica de ingresos": pedir un dibujo es claro por sí solo, así que no se
// adivina por parecido. Se reconoce el tema y la fecha; sin decir cuándo, son
// los últimos 12 meses. Lo que tenga más filtros ("por Nequi", "de Cali") lo
// contesta la consulta de siempre, y conGrafica() (index.js) busca su dibujo.
const { VentaEquipo, FallaCuenta } = require('../models');
const { analisisFinanciero } = require('../services/finanzas');
const { indicadoresOperacion } = require('../services/dashboardOperacion');
const { enCache } = require('../utils/cacheDashboard');
const { datos } = require('./perfiles');
const { periodoDe, enPeriodo, nombreMes } = require('./entidades');
const { columnas, conBarras, mesCorto } = require('./graficos');
const { notaMes } = require('./consultasCalculo');
const { MESES, plano, palabras, cop, deuda, recortar, ruta } = require('./texto');

const n = (k, uno, varios) => `${k} ${k === 1 ? uno : varios}`;
const mayus = (t) => t[0].toUpperCase() + t.slice(1);
const signo = (v) => `${v < 0 ? '-' : ''}${cop(Math.abs(v))}`;
const iso = (d) => d.toLocaleDateString('en-CA');
const ym = (d) => iso(d).slice(0, 7);
const enlace = (texto, a) => [{ texto, a }];
const FIN = enlace('Abrir Análisis Financiero', '/admin/analisis-financiero');

// ── Reconocer que piden un dibujo ──
const DIBUJO = /\b(graf[a-z]*|histogramas?)\b/;
// Estas también dicen otra cosa ("la imagen se ve en barras"): solo con un tema claro
const QUIZAS = /\b(diagramas?|estadisticas?|cuadros?|dibuj(a|ame|en|o)|pint(a|ame)|en (barras|columnas))\b/;
// "muéstrame cómo ha ido el año en una gráfica" pide los ingresos
const COMO_VA = /\bcomo (me |nos )?(ha ido|va|van|fue|vamos|voy) (en )?(el negocio|el ano|este ano|el mes|todo|mi negocio)?\b/;
const NO_PIDE = /\b(donde|para que|significa\w*|explic\w*|entiend\w*|no (veo|sale|aparece|carga|abre))\b/;
const RELLENO = new Set('hola chiki oye por favor porfa porfavor gracias me te haz hazme haga hagame haces hacer hacerme puedes podrias puede podria quiero quisiera necesito dame damelo muestra muestrame muestramelo muestrala mostrar mostrarme mostrame ensename ver verlo crea creame crear arma armame arma genera generame generar pon ponme ponlo ponmelo dibuja dibujame saca sacame trae traeme regalame un una unos unas el la los las lo mi mis de del con en sobre para y e eso esto ahora tambien asi barras columnas lineas torta pastel circular tipo comparar comparando comparado compara comparame evolucion'.split(' '));
const orillas = (t) => { const w = t.split(' ').filter(Boolean); while (w.length && RELLENO.has(w[0])) w.shift(); while (w.length && RELLENO.has(w.at(-1)) && !/\b(por|segun) tipos?$/.test(w.join(' '))) w.pop(); return w.join(' '); };
// null: no pide un dibujo. '': lo pide sin decir de qué
function sinGrafica(texto) {
  const t = plano(texto).replace(/[¿?¡!.,;:]+(?= |$)|[¿¡]/g, '').replace(COMO_VA, 'ingresos').trim();
  if (NO_PIDE.test(t)) return null;
  if (!DIBUJO.test(t)) { const x = QUIZAS.test(t) && orillas(t.replace(QUIZAS, ' ').replace(/\s+/g, ' ').trim()); return x && temaDe(x) ? x : null; }
  return orillas(t.replace(/\bgraf[a-z]*s? (de|en) (barras|columnas|lineas|torta|pastel)\b/g, ' ').replace(new RegExp(DIBUJO, 'g'), ' ').replace(/\s+/g, ' ').trim());
}

// ── Temas ── [clave, cómo lo dicen]. El orden importa: primero lo más preciso
const TEMAS = [
  ['ingresos_costos', /\b(ingresos?|ventas?) (y|con|contra|vs|versus|frente a) (los |mis )?(costos?|gastos)\b|\b(costos?|gastos) (y|con|contra|vs|versus) (los |mis )?(ingresos?|ventas)\b/],
  ['clientes_mes', /\bclientes? (que )?(nuevos?|llegan|llegaron|entraron)( (y|contra|vs) (bajas|clientes que se (van|fueron)|se (van|fueron)))?\b|\bnuevos clientes\b|\bcrecimiento( de (los )?clientes)?\b/],
  ['equipos', /\b(ventas? de )?(equipos?|dispositivos|fire ?tv)( vendidos)?\b/],
  ['bajas', /\b(clientes (que )?(se )?(van|fueron|perdidos)|bajas?( de (los )?clientes)?|cancelaciones|retiros)\b/],
  ['fallas', /\b(fallas?( y (los )?reportes)?|reportes?( de fallas?)?|danos|soporte)\b/],
  ['renovaciones', /\brenovaciones\b/], ['activaciones', /\bactivaciones\b/], ['recargas', /\b(gastos? (de|en) )?(recargas?|creditos)\b/],
  ['vencimientos', /\b(vencimientos?|(clientes (que )?|quienes )?(vencen|por vencer)|proximas renovaciones)\b/],
  ['deudas', /\b(deudas?|deudores|(clientes que |quienes )?(me )?deben|cartera|morosos)\b/],
  ['pantallas', /\b(pantallas?( (libres|ocupadas))?( y (libres|ocupadas))?|ocupacion|cupos|capacidad)\b/],
  ['ganancias', /\b(ganancias?|utilidad(es)?|ganado)\b/], ['costos', /\bcostos?\b/],
  ['pagos', /\bpagos( recibidos)?\b/],
  ['ingresos', /\b(ingresos?|ventas?|vendido|vendi|entradas|recaudos?|facturacion|facturado|dinero|plata|negocio|finanzas|financier[oa]s?)\b/],
];
const FECHA = new Set([...MESES, ...'hoy ayer pasado pasada anterior semana semanas semanal semanales quincena mes meses mensual mensuales ano anos anual anuales dia dias diario diarios diarias ultimo ultima ultimos ultimas este esta total historico historial siempre todo todos por cada a al hace dos tres seis hasta'.split(' ')]);
function temaDe(texto) {
  const t = plano(texto), x = TEMAS.find(([, re]) => re.test(t));
  // "fallas por tipo" no es una serie de fechas (comoPregunta)
  if (!x || (x[0] === 'fallas' && /\btipos?\b/.test(t))) return null;
  // Si sobra algo ("por nequi", "de Cali", "plan anual"), no es solo el tema
  const sobra = palabras(t.replace(x[1], ' ')).filter(w => !RELLENO.has(w) && !FECHA.has(w) && !/^\d{1,4}$/.test(w));
  return sobra.length || /\bplan(es)?\b/.test(t) ? null : x[0];
}
const soloTema = (texto) => plano(texto).match(TEMAS.find(([, re]) => re.test(plano(texto)))?.[1])?.[0] || '';
// Una palabra sola que otra consulta ya sabe dibujar
const ASI = [[/^planes?( mas vendidos)?$/, '¿qué plan se vende más?'], [/^(mis )?clientes?( activos)?$/, '¿cuántos clientes hay en cada plan?'], [/^(ciudad(es)?|pais(es)?)$/, null], [/^motivos?( de (las )?bajas?)?$/, '¿por qué se van los clientes?'], [/^(medios?|formas) de pago$|^bancos$/, '¿por qué medio me pagan más?'], [/^tipos? de fallas?$/, '¿cuál es la falla más común?'], [/^costos? (por|de cada|de la) pantallas?$/, 'costo por pantalla por año']];
const comoPregunta = (t) => (/\bfallas?\b/.test(t) && /\btipos?\b/.test(t) ? `cual es la falla mas comun ${t.replace(/\b(fallas?|tipos?|por|de|segun|cada)\b/g, ' ').replace(/\s+/g, ' ')}`.trim() : null) || ASI.find(([re]) => re.test(t))?.[1] || t;

// ── Fechas del dibujo ──
function tramos(t, desdeCuando, hoy = new Date()) {
  const p = periodoDe(t, hoy), cero = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()), mas = (d, k) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + k);
  const dice = (re) => re.test(t), fin = iso(cero);
  const deMeses = (a, k) => Array.from({ length: k }, (_, i) => { const m = ym(new Date(a.getFullYear(), a.getMonth() + i, 1)); return { clave: m, desde: `${m}-01`, hasta: `${m}-31`, nombre: mesCorto(m), titulo: mayus(nombreMes(m)), parcial: m === ym(cero) }; });
  const deDias = (a, b) => { const l = []; for (let d = a; d <= b; d = mas(d, 1)) l.push({ desde: iso(d), hasta: iso(d), nombre: d.toLocaleDateString('es-CO', { weekday: 'short' }).slice(0, 3), titulo: mayus(d.toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' })), parcial: iso(d) === fin }); return l; };
  const de7 = (a, b, hasta = b) => { const l = []; for (let d = a; d <= b; d = mas(d, 7)) { const f = mas(d, 6) > hasta ? hasta : mas(d, 6); l.push({ desde: iso(d), hasta: iso(f), nombre: iso(d) === iso(f) ? String(d.getDate()) : `${d.getDate()}-${f.getDate()}`, titulo: iso(d) === iso(f) ? `El ${d.getDate()} de ${MESES[d.getMonth()]}` : `Del ${d.getDate()}${d.getMonth() === f.getMonth() ? '' : ` de ${MESES[d.getMonth()]}`} al ${f.getDate()} de ${MESES[f.getMonth()]}`, parcial: iso(f) >= fin }); } return l; };
  if (dice(/\b(por|cada) anos?\b|\banual(es)?\b/) && !(p.tipo === 'anio')) {
    const a = Number((desdeCuando || fin).slice(0, 4));
    return { cuando: 'por año', l: Array.from({ length: hoy.getFullYear() - a + 1 }, (_, i) => ({ clave: String(a + i), desde: `${a + i}-01-01`, hasta: `${a + i}-12-31`, nombre: String(a + i), titulo: String(a + i), parcial: a + i === hoy.getFullYear() })) };
  }
  if (dice(/\b(por|cada) semanas?\b|\bsemanal(es)?\b|\bultimas (\d+ )?semanas\b/)) { const lunes = mas(cero, -((cero.getDay() + 6) % 7)); return { cuando: 'de las últimas 8 semanas', l: de7(mas(lunes, -49), mas(lunes, 6)) }; }
  if (dice(/\b(por|cada) dias?\b|\bdiari[oa]s?\b/) && !p.dicho) return { cuando: 'de los últimos 7 días', l: deDias(mas(cero, -6), cero) };
  if (p.dicho && p.tipo === 'dias') {
    let [a, b] = [p.desde, p.hasta].map(x => new Date(`${x}T00:00`));
    // Un solo día no se compara con nada: se ve junto a los seis anteriores
    if (iso(a) === iso(b)) { a = mas(b, -6); return { cuando: `de los 7 días hasta ${p.nombre}`, l: deDias(a, b) }; }
    return { cuando: `de ${p.nombre}`, l: (b - a) / 86400000 < 12 ? deDias(a, b) : de7(a, b) };
  }
  if (p.dicho && p.tipo === 'mes' && !dice(/\b(por|cada) mes(es)?\b|\bmes a mes\b|\bmensual(es)?\b/)) {
    const [a, m] = p.desde.split('-').map(Number), ultimo = new Date(a, m, 0);
    return { cuando: `de ${p.nombre}`, unMes: p.desde, l: de7(new Date(a, m - 1, 1), p.enCurso ? cero : ultimo, p.enCurso ? cero : ultimo) };
  }
  if (p.dicho && p.tipo === 'anio') { const a = Number(p.nombre); return { cuando: `de ${a}`, l: deMeses(new Date(a, 0, 1), a === hoy.getFullYear() ? hoy.getMonth() + 1 : 12) }; }
  if (p.dicho && p.tipo === 'meses') { const [a, m] = p.desde.split('-').map(Number), [b, k] = p.hasta.split('-').map(Number); return { cuando: `de ${p.nombre}`, l: deMeses(new Date(a, m - 1, 1), (b - a) * 12 + k - m + 1) }; }
  return { cuando: 'de los últimos 12 meses', l: deMeses(new Date(hoy.getFullYear(), hoy.getMonth() - 11, 1), 12) };
}

// ── De dónde sale cada cifra ──
const conFecha = async (que) => {
  const d = await datos();
  if (que === 'renovaciones' || que === 'activaciones') return d.pagos.filter(p => p.tipo === (que === 'renovaciones' ? 'renovacion' : 'activacion')).map(p => ({ fecha: p.fecha, v: 1, monto: p.monto }));
  if (que === 'pagos') return d.pagos.map(p => ({ fecha: p.fecha, v: 1, monto: p.monto }));
  if (que === 'clientes_mes') return d.clientes.filter(c => c.desde).map(c => ({ fecha: c.desde, v: 1 }));
  if (que === 'bajas') return d.bajas.map(b => ({ fecha: b.fecha, v: 1 }));
  if (que === 'fallas') return (await FallaCuenta.findAll({ attributes: ['fecha'], raw: true })).map(f => ({ fecha: f.fecha, v: 1 }));
  const equipos = (await VentaEquipo.findAll({ attributes: ['fecha', 'precioVenta', 'itemQuantity'], raw: true })).filter(e => !e.fecha || e.fecha <= d.hoy);
  if (que === 'equipos') return equipos.map(e => ({ fecha: e.fecha, v: Number(e.itemQuantity) || 1, monto: Number(e.precioVenta) || 0 }));
  return [...d.pagos.map(p => ({ fecha: p.fecha, v: p.monto })), ...equipos.map(e => ({ fecha: e.fecha, v: Number(e.precioVenta) || 0 }))];
};
const QUE = {
  ingresos: ['Ingresos', null, FIN], ganancias: ['Ganancia, antes de gastos fijos,', null, FIN], costos: ['Costos', null, FIN], recargas: ['Gasto en recargas', null, enlace('Abrir Costo Pantalla', '/admin/costo-pantalla')],
  renovaciones: ['Renovaciones', ['renovación', 'renovaciones'], enlace('Abrir Pagos', '/admin/payments')], activaciones: ['Activaciones', ['activación', 'activaciones'], enlace('Abrir Pagos', '/admin/payments')], pagos: ['Pagos de licencias', ['pago', 'pagos'], enlace('Abrir Pagos', '/admin/payments')],
  equipos: ['Equipos vendidos', ['equipo', 'equipos'], enlace('Abrir Análisis Dispositivos', '/admin/analisis-dispositivos')], clientes_mes: ['Clientes nuevos', ['cliente nuevo', 'clientes nuevos'], enlace('Abrir Análisis Clientes', '/admin/analisis-clientes')],
  bajas: ['Bajas', ['baja', 'bajas'], enlace('Abrir Análisis de Bajas', '/admin/analisis-bajas')], fallas: ['Fallas', ['falla', 'fallas'], enlace('Abrir Fallas y Soporte', '/admin/fallas')],
};
// Lo que se registra por mes en Análisis Financiero, y no por día
const CAMPO = { ingresos: 'ingresos', ganancias: 'ganancia', costos: 'costos', recargas: 'recargas' };
const SIGUE = { ingresos: ['Gráfica de ingresos y costos', 'Gráfica de ingresos por semana', 'Gráfica de medios de pago'], bajas: ['Gráfica de motivos de baja', 'Gráfica de clientes nuevos'], fallas: ['Gráfica de fallas por tipo', 'Gráfica de disponibilidad del servicio', 'Muéstrame el centro de operaciones'], clientes_mes: ['Gráfica de bajas', 'Gráfica de clientes por plan'] };

async function porFechas(tema, t) {
  const [titulo, unidad, enlaces] = QUE[tema], campo = CAMPO[tema], serie = campo && (await analisisFinanciero({})).serie, dinero = !unidad;
  const filas = tema === 'ingresos' || !campo ? await conFecha(tema) : null, primera = (campo ? serie.map(m => m.mes) : filas.map(f => f.fecha).filter(Boolean)).sort()[0];
  let { l, cuando, unMes } = tramos(t, primera), nota = '';
  // Los costos solo tienen mes: no se pueden repartir en semanas ni días
  if (campo && tema !== 'ingresos' && !l[0]?.clave) { nota = ` ${tema === 'ganancias' ? 'La ganancia se calcula' : 'Los costos se registran'} por mes, así que no la puedo separar en días.`.replace('no la puedo', tema === 'ganancias' ? 'no la puedo' : 'no los puedo'); ({ l, cuando } = tramos('', primera)); unMes = null; }
  const deSerie = !!campo && !!l[0]?.clave;
  // Antes del primer registro no hubo cero: no había datos
  const inicio = l.findIndex(x => primera && x.hasta.slice(0, primera.length) >= primera);
  l = inicio < 0 ? [] : l.slice(inicio);
  const pasos = l.map((x) => {
    const suyas = deSerie ? null : filas.filter(f => f.fecha && f.fecha >= x.desde && f.fecha <= x.hasta);
    return { ...x, valor: deSerie ? serie.filter(m => m.mes.startsWith(x.clave)).reduce((s, m) => s + (Number(m[campo]) || 0), 0) : suyas.reduce((s, f) => s + f.v, 0), monto: suyas?.reduce((s, f) => s + (f.monto || 0), 0) || 0 };
  });
  const total = pasos.reduce((s, x) => s + x.valor, 0), ver = (v) => (dinero ? signo(v) : n(v, ...unidad)), sugerencias = SIGUE[tema];
  if (!pasos.some(x => x.valor)) return { texto: `No hay ${tema === 'equipos' ? 'equipos vendidos' : unidad ? unidad[1] : tema} ${cuando === 'por año' ? 'para dibujar' : cuando.replace(/^de (?=esta |la (semana|quincena))/, '').replace(/^de /, 'en ')}.${nota}`, sugerencias: ['Gráfica de ingresos', 'Gráfica de bajas', 'Gráfica de clientes por plan'], enlaces };
  const mejor = pasos.reduce((a, b) => (b.valor > a.valor ? b : a)), grafico = columnas(pasos.map(x => ({ ...x, marcado: x === mejor })), { dinero });
  // Pagos usa la fecha y Análisis Financiero el mes facturado: si difieren, se dice
  if (tema === 'ingresos' && deSerie && l[0].clave.length === 7) nota += await notaMes(serie.filter(m => l.some(x => x.clave === m.mes)));
  const suMes = unMes && tema === 'ingresos' && serie.find(m => m.mes === unMes);
  if (suMes && Math.abs(suMes.ingresos - total) >= 1) nota += ` En Análisis Financiero ese mes suma ${cop(suMes.ingresos)}, porque usa el mes facturado.`;
  const negativos = pasos.some(x => x.valor < 0);
  return {
    texto: `${titulo} ${cuando}: ${ver(total)}. Lo más alto fue ${mejor.titulo[0].toLowerCase()}${mejor.titulo.slice(1)}, con ${ver(mejor.valor)}.${nota}${!deSerie && tema === 'ingresos' ? ' Va por fecha de pago.' : ''}${grafico ? '' : negativos ? ' No lo dibujo porque hubo pérdidas: van escritas abajo.' : ' Solo hay datos de una fecha, así que no hay con qué comparar en un dibujo.'}`,
    grafico, ...recortar([...pasos].reverse().map(x => ({ titulo: x.titulo, detalle: [ver(x.valor), x.monto > 0 && cop(x.monto), x.parcial && 'en curso'].filter(Boolean).join(' · ') }))), enlaces, sugerencias,
  };
}

async function ingresosYCostos(t) {
  const { serie } = await analisisFinanciero({}), { l, cuando } = tramos(/\b(semanas?|dias?|hoy|ayer|quincena)\b/.test(t) || periodoDe(t).tipo === 'mes' ? '' : t, serie[0]?.mes);
  const pasos = l.map(x => { const ms = serie.filter(m => m.mes.startsWith(x.clave)); return ms.length && { ...x, valor: ms.reduce((s, m) => s + m.ingresos, 0), otro: ms.reduce((s, m) => s + m.costos, 0) }; }).filter(Boolean);
  if (!pasos.length) return { texto: `No hay ingresos ni costos ${cuando}.`, enlaces: FIN };
  const a = pasos.reduce((s, x) => s + x.valor, 0), b = pasos.reduce((s, x) => s + x.otro, 0);
  return { texto: `Ingresos y costos ${cuando}: entraron ${cop(a)} y los costos fueron ${cop(b)}. ${a >= b ? 'Quedaron' : 'Faltaron'} ${cop(Math.abs(a - b))}, antes de gastos fijos.`, grafico: columnas(pasos, { series: ['Ingresos', 'Costos'] }),
    ...recortar([...pasos].reverse().map(x => ({ titulo: x.titulo, detalle: `${cop(x.valor)} · costos ${cop(x.otro)}` }))), enlaces: FIN, sugerencias: ['Gráfica de ganancias', 'Gráfica de recargas'] };
}

const operacion = () => enCache('operacion', () => indicadoresOperacion());
async function deHoy(tema) {
  if (tema === 'deudas') {
    const l = (await datos()).clientes.filter(c => c.debe).sort((a, b) => b.montoDebe - a.montoDebe), enlaces = enlace('Abrir Planificador', '/admin/planificador');
    if (!l.length) return { texto: 'Ningún cliente tiene deuda de licencias.', enlaces };
    const usd = l.reduce((s, c) => s + c.montoDebeUSD, 0);
    return { texto: `${n(l.length, 'cliente debe', 'clientes deben')} ${deuda(l.reduce((s, c) => s + c.montoDebe, 0), usd) || 'un monto sin registrar'}.${usd ? ' Las barras comparan solo los pesos.' : ''}`, ...recortar(conBarras(l.map(c => ({ titulo: c.nombre, detalle: deuda(c.montoDebe, c.montoDebeUSD) || 'sin monto', a: ruta(c.id) })), l.map(c => c.montoDebe))), enlaces };
  }
  const o = await operacion(), enlaces = enlace('Abrir Planificador', '/admin/planificador');
  if (tema === 'pantallas') {
    const { ocupadas, libres, total, pctOcupacion } = o.capacidad;
    return { texto: total ? `${ocupadas} de ${total} pantallas están ocupadas, el ${pctOcupacion}%.` : 'No hay pantallas registradas.', filas: conBarras([{ titulo: 'Ocupadas', detalle: String(ocupadas) }, { titulo: 'Libres', detalle: String(libres) }], [ocupadas, libres]), enlaces, sugerencias: ['Gráfica de clientes por plan'] };
  }
  const l = o.guia.slice(0, 12).map(d => ({ d, x: new Date(`${d.fecha}T12:00`) })), total = l.reduce((s, { d }) => s + d.clientes.length, 0);
  return { texto: total ? `En los próximos ${l.length} días ${total === 1 ? 'vence 1 cliente' : `vencen ${total} clientes`}. Si renuevan igual que la última vez entrarían ${cop(l.reduce((s, { d }) => s + d.valor, 0))}.` : `Nadie vence en los próximos ${l.length} días.`,
    grafico: columnas(l.map(({ d, x }) => ({ nombre: String(x.getDate()), titulo: x.toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' }), valor: d.clientes.length })), { dinero: false }),
    ...recortar(l.filter(({ d }) => d.clientes.length).map(({ d, x }) => ({ titulo: mayus(x.toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'short' })), detalle: `${n(d.clientes.length, 'cliente', 'clientes')} · ${cop(d.valor)}` }))), enlaces, sugerencias: ['¿Quién vence esta semana?'] };
}

async function graficar(texto) {
  const t = plano(texto), tema = temaDe(t) || 'ingresos';
  return tema === 'ingresos_costos' ? ingresosYCostos(t) : ['deudas', 'pantallas', 'vencimientos'].includes(tema) ? deHoy(tema) : porFechas(tema, t);
}

// "¿y del año pasado?" o "¿y los costos?" después de un dibujo
function sigueDibujo(texto, previo) {
  if (previo.intencion !== 'graficar' || !previo.texto) return null;
  const t = plano(texto).replace(/[¿?¡!.,]/g, '').trim(), x = orillas(t);
  if (/^y\b/.test(t) && temaDe(x)) return x;
  const f = t.replace(/^y /, ''), ws = palabras(f);
  return ws.length && ws.every(w => FECHA.has(w) || /^20\d\d$/.test(w) || RELLENO.has(w)) && (periodoDe(f).dicho || /\b(por|cada) (dia|semana|mes|ano)\b/.test(f)) ? `${soloTema(previo.texto)} ${f}` : null;
}

// "ingresos por Nequi": un tema con un filtro, que mes a mes sí se puede dibujar
const conFiltro = (t) => /\b(ingresos?|ventas?|pagos|renovaciones|activaciones|bajas?|se (van|fueron))\b/.test(plano(t)) && !/\b(por|cada|segun) (el |la )?(mes|ano|dia|semana|plan|ciudad|pais|medio|canal|tipo|motivo|cliente|equipo|cuenta|banco|marca|dispositivo)\w*\b/.test(plano(t));

// Una lista cuyas filas empiezan por la misma clase de cifra también se compara
// en barras: "$330.000 · 83%", "4 clientes · 57%", "82%"
function barrasDe(filas = []) {
  const l = filas.map(f => String(f.detalle || '').match(/^(\$)?(\d[\d.]*(?:,\d+)?)(%| [a-záéíóúñ]+)?/));
  if (l.length < 2 || l.some(m => !m)) return null;
  const clase = l.map(m => (m[1] ? '$' : (m[3] || '').trim().replace(/(es|s)$/, '')));
  if (new Set(clase).size > 1 || !clase[0]) return null;
  const x = conBarras(filas, l.map(m => Number(m[2].replace(/\./g, '').replace(',', '.'))));
  return x === filas ? null : x;
}

const OPCIONES = ['Gráfica de ingresos', 'Gráfica de ingresos y costos', 'Gráfica de bajas', 'Gráfica de clientes por plan', 'Gráfica de medios de pago', 'Gráfica de fallas', 'Gráfica de disponibilidad del servicio'];
module.exports = { OPCIONES, barrasDe, comoPregunta, conFiltro, graficar, sigueDibujo, sinGrafica, temaDe, tramos };
