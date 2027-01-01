// Inventario, recargas y márgenes. Solo leen, y usan los servicios y reglas de
// cada página para que las cifras coincidan.
const { CostoPantalla } = require('../models');
const { inventario } = require('../services/inventario');
const { rendimientoPlanes } = require('../services/rendimientoPlanes');
const { analisisFinanciero, claveMes } = require('../services/finanzas');
const { indicadoresOperacion } = require('../services/dashboardOperacion');
const { enCache } = require('../utils/cacheDashboard');
const { mesesCorridos } = require('../utils/corridos');
const { getPeriodoActual, todayStr } = require('../utils/dateUtils');
const { periodoDe, enPeriodo, nombreMes } = require('./entidades');
const { ponderado } = require('./consultasNegocio');
const { plano, palabras, dias, cop, usd, recortar } = require('./texto');

const num = (v) => Number(v) || 0;
const n = (k, uno, varios) => `${k} ${k === 1 ? uno : varios}`;
const pct = (v) => (v == null ? 'sin datos' : `${String(Math.round(v * 10) / 10).replace('.', ',')}%`);
const signo = (v) => `${v < 0 ? '-' : ''}${cop(Math.abs(v))}`;
const fila = (titulo, detalle) => ({ titulo, detalle });
const suma = (l, f) => l.reduce((s, x) => s + f(x), 0);
const cuandoEs = (p) => (p.tipo === 'dias' ? p.nombre : `en ${p.nombre}`);
const mayus = (t) => t[0].toUpperCase() + t.slice(1);
const agrupar = (l, clave) => { const m = new Map(); for (const x of l) { const k = clave(x); if (!m.has(k)) m.set(k, []); m.get(k).push(x); } return [...m]; };
const edad = (f) => Math.max(0, Math.round((Date.parse(todayStr()) - Date.parse(f)) / 86400000));

// ── Inventario ──
// "el fire tv stick" → las referencias que más palabras tienen en común
const GENERICAS = new Set(['tv', 'de', 'el', 'la', 'con', 'y', 'equipo', 'equipos']);
function filtrarReferencia(items, texto) {
  const dichas = new Set(palabras(texto)), refs = [...new Set(items.map(i => i.referencia))];
  const puntos = refs.map(r => ({ r, k: new Set(palabras(r).filter(w => !GENERICAS.has(w) && dichas.has(w))).size }));
  const mejor = Math.max(0, ...puntos.map(x => x.k));
  if (!mejor) return { items, de: '', refs };
  const elegidas = puntos.filter(x => x.k === mejor).map(x => x.r);
  return { items: items.filter(i => elegidas.includes(i.referencia)), de: elegidas.length === 1 ? elegidas[0] : null, refs: elegidas };
}

async function equipos(texto) {
  const t = plano(texto), dice = (re) => re.test(t), todos = await inventario();
  const enlaces = [{ texto: 'Abrir Inventario', a: '/admin/devices' }, { texto: 'Abrir Análisis de Inventario', a: '/admin/analisis-inventario' }];
  if (!todos.length) return { texto: 'No hay equipos registrados en Inventario.', enlaces: enlaces.slice(0, 1) };
  const { items: l, de, refs } = filtrarReferencia(todos, texto), cual = de ? ` de ${de}` : '';
  const bodega = l.filter(i => i.situacion === 'En Bodega'), hay = suma(bodega, i => i.unidades), porRef = (xs) => agrupar(xs, i => i.referencia);

  // Lo comprado se puede separar por fecha; lo que hay en bodega es lo de hoy
  const p = periodoDe(texto), conFecha = p.dicho && p.tipo !== 'todo' && p.nombre !== 'hoy';
  const compras = conFecha ? l.filter(i => i.fechaCompra && enPeriodo(p, i.fechaCompra)) : l, cuando = conFecha ? ` ${cuandoEs(p)}` : '';
  const nota = conFecha ? ' Es la situación de hoy: no separé por la fecha que dijiste.' : '';

  if (dice(/\bproveedor(es)?\b|\ba quien le (compre|compro|compramos)\b|\bdonde (compre|compro|compramos)\b/)) {
    const g = agrupar(compras, i => i.proveedor).map(([k, xs]) => ({ k, u: suma(xs, i => i.unidades), c: suma(xs, i => i.costoTotal) })).sort((a, b) => b.c - a.c || b.u - a.u);
    if (!g.length) return { texto: `No hay compras de equipos registradas${cuando}.`, enlaces };
    return { texto: g.length === 1 ? `${cuando ? `${mayus(cuando.trim())}, todo` : 'Todo'}${cual} se lo compraste a ${g[0].k}.` : `Al que más le has comprado${cual}${cuando} es ${g[0].k}: ${cop(g[0].c)}.`, ...recortar(g.map(x => fila(x.k, `${n(x.u, 'equipo', 'equipos')} · ${cop(x.c)}`))), enlaces };
  }
  if (dice(/\b(cuanto (tiempo )?(lleva\w*|tienen)|guardad\w*|antiguedad|mas viejos?|estancad\w*|quietos?|rotacion)\b/)) {
    const f = bodega.filter(i => i.fechaCompra).sort((a, b) => (a.fechaCompra < b.fechaCompra ? -1 : 1)), sin = suma(bodega, i => i.unidades) - suma(f, i => i.unidades);
    if (!f.length) return { texto: hay ? `Hay ${n(hay, 'equipo', 'equipos')}${cual} en bodega, pero sin fecha de compra registrada.` : `No hay equipos${cual} en bodega.`, enlaces };
    return { texto: `Los equipos${cual} en bodega llevan guardados ${dias(Math.round(suma(f, i => edad(i.fechaCompra) * i.unidades) / suma(f, i => i.unidades)))} en promedio. El más antiguo lleva ${dias(edad(f[0].fechaCompra))}.${sin ? ` ${n(sin, 'equipo no tiene', 'equipos no tienen')} fecha de compra y no cuenta${sin === 1 ? '' : 'n'}.` : ''}${nota}`, ...recortar(f.map(i => fila(i.referencia, `${dias(edad(i.fechaCompra))}${i.unidades > 1 ? ` · ${i.unidades} unidades` : ''}`))), enlaces };
  }
  if (dice(/\b(utilidad|margen|rentabl\w*|ganancias?|gano|gana|ganar|ganaria|deja|dejan)\b/)) {
    // Ganancia ÷ costo, ponderada por unidades, solo con costo y precio
    const g = porRef(l.filter(i => i.costo > 0 && i.precio > 0)).map(([k, xs]) => { const c = suma(xs, i => i.costo * i.unidades), v = suma(xs, i => i.precio * i.unidades); return { k, m: ((v - c) / c) * 100, u: (v - c) / suma(xs, i => i.unidades) }; }).sort((a, b) => b.m - a.m);
    if (!g.length) return { texto: `Los equipos${cual} no tienen costo y precio sugerido registrados, así que no puedo calcular su utilidad.`, enlaces };
    const pot = suma(bodega, i => i.ganancia);
    return { texto: `${g.length === 1 ? `${g[0].k} deja` : `La referencia que más utilidad deja es ${g[0].k}, con`} ${pct(g[0].m)} sobre su costo: ${signo(g[0].u)} por equipo, al precio sugerido.${hay ? ` Si vendes lo que hay${cual} en bodega, ganarías ${signo(pot)}.` : ''}${nota}`, ...recortar(g.map(x => fila(x.k, `${pct(x.m)} · ${signo(x.u)} por equipo`))), enlaces };
  }
  if (dice(/\b(capital|valor|vale|valen|plata)\b/) && dice(/\b(bodega|inventario|guardad\w*|stock|capital|parad\w*)\b/)) {
    const c = suma(bodega, i => i.costoTotal), v = suma(bodega, i => i.precio * i.unidades);
    return { texto: hay ? `Tienes ${cop(c)} en ${n(hay, 'equipo', 'equipos')}${cual} en bodega. Al precio sugerido se venderían por ${cop(v)}.${nota}` : `No hay equipos${cual} en bodega.`, ...recortar(porRef(bodega).map(([k, xs]) => ({ k, u: suma(xs, i => i.unidades), c: suma(xs, i => i.costoTotal) })).sort((a, b) => b.c - a.c).map(x => fila(x.k, `${n(x.u, 'equipo', 'equipos')} · ${cop(x.c)}`))), enlaces };
  }
  if (dice(/\b(invert\w*|gast\w*|compr\w*)\b/)) {
    const c = suma(compras, i => i.costoTotal), u = suma(compras, i => i.unidades);
    return { texto: u ? `${conFecha ? `${mayus(cuandoEs(p))} compraste` : 'Has comprado'} ${n(u, 'equipo', 'equipos')}${cual} por ${cop(c)}.` : `No hay compras de equipos registradas${cual}${cuando}.`, ...recortar(porRef(compras).map(([k, xs]) => ({ k, u: suma(xs, i => i.unidades), c: suma(xs, i => i.costoTotal) })).sort((a, b) => b.c - a.c).map(x => fila(x.k, `${n(x.u, 'equipo', 'equipos')} · ${cop(x.c)}`))), enlaces };
  }
  if (dice(/\b(cost\w*|cuesta\w*|precios?|valen?|sale|salio|salieron)\b/)) {
    const g = porRef(l.filter(i => i.costo > 0)).map(([k, xs]) => { const u = suma(xs, i => i.unidades), pr = xs.filter(i => i.precio > 0); return { k, u, c: suma(xs, i => i.costo * i.unidades) / u, v: pr.length ? suma(pr, i => i.precio * i.unidades) / suma(pr, i => i.unidades) : null }; }).sort((a, b) => b.u - a.u);
    if (!g.length) return { texto: `Los equipos${cual} no tienen costo registrado.`, enlaces };
    const a = g[0];
    return { texto: g.length === 1 ? `${a.k} te ha costado en promedio ${cop(a.c)} por equipo${a.v ? ` y su precio sugerido es ${cop(a.v)}` : ''}.${nota}` : `Esto te ha costado en promedio cada equipo:${nota}`, ...(g.length > 1 ? recortar(g.map(x => fila(x.k, `${cop(x.c)}${x.v ? ` · se sugiere vender en ${cop(x.v)}` : ''}`))) : {}), enlaces };
  }
  const otros = suma(l.filter(i => !['En Bodega', 'Vendido'].includes(i.situacion)), i => i.unidades);
  return {
    texto: `Hay ${n(hay, 'equipo', 'equipos')}${cual || (de === null ? ' de lo que buscas' : '')} en bodega, de ${suma(l, i => i.unidades)} registrados.${otros ? ` ${n(otros, 'está', 'están')} en otro estado, como averiado o en garantía.` : ''}${nota}`,
    ...recortar(porRef(bodega).map(([k, xs]) => fila(k, n(suma(xs, i => i.unidades), 'equipo', 'equipos'))).concat(hay ? [] : refs.slice(0, 3).map(r => fila(r, 'agotado')))), enlaces,
  };
}

// ── Recargas al proveedor (Costo Pantalla) ──
async function recargasHechas(texto) {
  const t = plano(texto), dice = (re) => re.test(t), enlaces = [{ texto: 'Abrir Costo Pantalla', a: '/admin/costo-pantalla' }];
  const todas = (await CostoPantalla.findAll({ attributes: ['anio', 'mes', 'fecha', 'creditos', 'itemQuantity', 'costoCOP', 'impuesto4x100COP', 'costoUSD', 'trm', 'medioPago'], raw: true }))
    .map(f => ({ ...f, ym: claveMes(f), dia: /^\d{4}-\d{2}-\d{2}/.test(String(f.fecha || '')) ? f.fecha.slice(0, 10) : null, medio: String(f.medioPago || '').trim() || 'Sin registrar', gasto: num(f.costoCOP) + num(f.impuesto4x100COP) }))
    .filter(f => f.ym).sort((a, b) => (b.dia || b.ym).localeCompare(a.dia || a.ym));
  if (!todas.length) return { texto: 'No hay recargas registradas.', enlaces };
  const cuandoFue = (f) => f.dia || nombreMes(f.ym);
  const una = (f) => fila(cuandoFue(f), [cop(f.gasto), num(f.trm) > 0 && `dólar a ${cop(f.trm)}`, f.medio !== 'Sin registrar' && f.medio].filter(Boolean).join(' · '));
  const p = periodoDe(texto);
  if (dice(/\bultim[oa]s?\b/) && !(p.dicho && p.tipo !== 'mes')) {
    const u = todas[0];
    return { texto: `La última recarga fue ${u.dia ? `el ${u.dia}` : `en ${nombreMes(u.ym)}`}: ${cop(u.gasto)}${num(u.costoUSD) > 0 ? ` (${usd(u.costoUSD)})` : ''}, con el 4x1000 incluido${u.medio === 'Sin registrar' ? '' : `, por ${u.medio}`}.`, ...recortar(todas.map(una)), enlaces };
  }
  // Sin decir cuándo: el año en curso, o el último que tenga recargas
  const anio = todas[0].ym.slice(0, 4), l = todas.filter(f => (p.dicho ? (p.tipo === 'dias' ? f.dia && enPeriodo(p, f.dia) : enPeriodo(p, f.ym)) : f.ym.startsWith(anio)));
  const cuando = p.dicho ? cuandoEs(p) : `en ${anio}`;
  if (!l.length) return { texto: `No hay recargas registradas ${cuando}.`, enlaces, sugerencias: ['¿Cuál fue la última recarga?'] };
  // «¿Cuántos créditos recargué?»: los comprados, no el saldo ni los que faltan
  if (dice(/\bcreditos?\b/)) {
    const con = l.filter(f => num(f.creditos) > 0), sin = l.length - con.length, total = suma(con, f => num(f.creditos)), cr = (v) => `${Math.round(v).toLocaleString('es-CO')} créditos`;
    if (!con.length) return { texto: `Las recargas ${cuando} no tienen los créditos anotados.`, enlaces };
    if (dice(/\b(por|cada) ano\b/)) {
      const g = agrupar(todas.filter(f => num(f.creditos) > 0), f => f.ym.slice(0, 4)).sort((a, b) => b[0].localeCompare(a[0]));
      return { texto: `En ${g[0][0]} recargaste ${cr(suma(g[0][1], f => num(f.creditos)))}.`, ...recortar(g.map(([a, xs]) => fila(a, `${cr(suma(xs, f => num(f.creditos)))} en ${n(xs.length, 'recarga', 'recargas')}`))), enlaces };
    }
    return { texto: `${mayus(cuando)} recargaste ${cr(total)} en ${n(con.length, 'recarga', 'recargas')}: alcanzan para ${n(Math.floor(total / 6), 'cuenta', 'cuentas')}, a 6 por cuenta. Son los que compraste, no el saldo.${sin ? ` ${n(sin, 'recarga no tiene', 'recargas no tienen')} los créditos anotados.` : ''}`, ...recortar(con.map(f => fila(cuandoFue(f), `${cr(num(f.creditos))} · ${cop(f.gasto)}`))), enlaces };
  }
  const gasto = suma(l, f => f.gasto), trm = ponderado(l, 'trm', 'costoUSD'), medios = agrupar(l, f => f.medio).map(([k, xs]) => ({ k, g: suma(xs, f => f.gasto), c: xs.length })).sort((a, b) => b.g - a.g);
  if (dice(/\b(dolar(es)?|trm)\b/)) {
    const u = todas.find(f => num(f.trm) > 0);
    if (!trm) return { texto: `Las recargas ${cuando} no tienen el dólar registrado.`, enlaces };
    return { texto: `${mayus(cuando)} pagaste el dólar a ${cop(trm)} en promedio. En la última recarga, ${u.dia ? `el ${u.dia}` : `en ${nombreMes(u.ym)}`}, fue a ${cop(u.trm)}. Es lo que pagaste, no el dólar de hoy.`, ...recortar(l.filter(f => num(f.trm) > 0).map(f => fila(cuandoFue(f), cop(f.trm)))), enlaces };
  }
  if (dice(/\b(medios?|metodos?|con que|por donde|como pag\w*)\b/)) {
    return { texto: `${mayus(cuando)} ${medios.length === 1 ? 'todas las recargas se pagaron' : 'la mayor parte de las recargas se pagó'} por ${medios[0].k}: ${cop(medios[0].g)}.`, ...recortar(medios.map(m => fila(m.k, `${cop(m.g)} · ${n(m.c, 'recarga', 'recargas')}`))), enlaces };
  }
  return { texto: `${mayus(cuando)} gastaste ${cop(gasto)} en ${n(l.length, 'recarga', 'recargas')}, con el 4x1000 incluido.${trm ? ` El dólar salió en promedio a ${cop(trm)}.` : ''}`, ...recortar(l.map(una)), enlaces };
}

// ── Márgenes ──
async function margenPlanes(texto) {
  const enlaces = [{ texto: 'Abrir Planes', a: '/admin/plans' }, { texto: 'Abrir Análisis Costo Pantalla', a: '/admin/analisis-costo-pantalla' }];
  const { planes } = await enCache('asistente-planes', () => rendimientoPlanes());
  const nombre = (p) => String(p.plan || '').replace(/^Plan\s+/i, '');
  const l = planes.filter(p => p.costoEstimado != null && p.margenPctEstimado != null && p.costoEstimado > 0).sort((a, b) => b.margenPctEstimado - a.margenPctEstimado);
  if (!l.length) return { texto: 'Aún no hay ventas y costos suficientes para calcular el margen de cada plan.', enlaces };
  const peor = /\b(peor|menos|menor|mas bajo)\b/.test(plano(texto)), a = peor ? l.at(-1) : l[0], mas = l.reduce((m, p) => (p.margenEstimado > m.margenEstimado ? p : m));
  return {
    texto: `El plan con ${peor ? 'el margen más bajo' : 'mejor margen'} es ${nombre(a)}${a.margenPctEstimado < 0 ? `, y cuesta más de lo que entra: ${pct(a.margenPctEstimado)}` : `: de cada $100 te quedan $${Math.round(a.margenPctEstimado)}`}.${!peor && mas !== a ? ` En plata total, el que más ha dejado es ${nombre(mas)}, con ${signo(mas.margenEstimado)}.` : ''} Es un estimado de todo el historial, con lo que costaba cada pantalla en el año de la venta y sin gastos fijos.`,
    ...recortar(l.map(p => fila(nombre(p), `${pct(p.margenPctEstimado)} · deja ${signo(p.margenEstimado)}`))), enlaces,
  };
}

const mesDesde = (atras) => { const { anioActual, mesActual } = getPeriodoActual(), d = new Date(anioActual, mesActual - 1 - atras, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
// Los meses que pidió; si no dijo, los últimos 12 hasta hoy (utils/corridos.js)
async function mesesPedidos(texto) {
  const p = periodoDe(texto), f = await analisisFinanciero({}), [a, b] = p.dicho ? [p.desde.slice(0, 7), p.hasta.slice(0, 7)] : [mesDesde(11), mesDesde(0)];
  const l = p.dicho ? f.serie.filter(m => m.mes >= a && m.mes <= b) : mesesCorridos(f.serie, ['ingLicencias', 'ingEquipos', 'recargas', 'impuesto', 'costoEquipos', 'ingresos', 'costos', 'ganancia'], b).slice(-12), t = (k) => suma(l, m => m[k]);
  // Los costos se registran por mes: una semana se contesta con su mes completo
  const cuando = !p.dicho ? 'En los últimos 12 meses, hasta hoy,' : p.tipo === 'dias' ? `En ${a === b ? nombreMes(a) : `${nombreMes(a)} a ${nombreMes(b)}`}` : `En ${p.nombre}`;
  return { l, t, cuando, serie: f.serie, avisa: `${p.dicho && p.tipo === 'dias' ? ' Los costos se registran por mes, por eso es el mes completo.' : ''}${l.some(m => m.parcial) ? ' El mes en curso aún no cierra.' : ''}` };
}
const partes = (t) => ({ licencias: [t('ingLicencias'), t('recargas') + t('impuesto')], equipos: [t('ingEquipos'), t('costoEquipos')] });
const FIN = [{ texto: 'Abrir Análisis Financiero', a: '/admin/analisis-financiero' }];

async function margen(texto) {
  const p0 = periodoDe(texto).dicho, { l, t, cuando, avisa, serie } = await mesesPedidos(texto), ing = t('ingresos'), g = t('ganancia');
  if (!ing) return { texto: `${cuando} no hay ingresos registrados para calcular el margen.`, enlaces: FIN };
  const { licencias: a, equipos: b } = partes(t), de = ([i, c]) => (i > 0 ? `${pct(((i - c) / i) * 100)} · deja ${signo(i - c)}` : 'sin ventas');
  return { texto: `${cuando} el margen fue ${pct((g / ing) * 100)}: entraron ${cop(ing)} y quedaron ${signo(g)}, antes de gastos fijos.${avisa}`, filas: [fila('Licencias', de(a)), fila('Equipos', de(b)), ...(l.length > 1 ? (p0 ? l : serie).slice(-3).reverse().filter(m => m.ingresos > 0).map(m => fila(mayus(nombreMes(m.mes)), `${pct(m.margen)}${m.parcial ? ' · en curso' : ''}`)) : [])], enlaces: FIN };
}

async function lineas(texto) {
  const { t, cuando, avisa } = await mesesPedidos(texto), { licencias: [a, ca], equipos: [b, cb] } = partes(t), ga = a - ca, gb = b - cb;
  if (!a && !b) return { texto: `${cuando} no hay ventas registradas.`, enlaces: FIN };
  const gana = ga === gb ? 'licencias y equipos dejaron lo mismo' : ga > gb ? `dejaron más las licencias: ${signo(ga)}, contra ${signo(gb)} de los equipos` : `dejaron más los equipos: ${signo(gb)}, contra ${signo(ga)} de las licencias`;
  return { texto: `${cuando} ${gana}, antes de gastos fijos.${b > 0 && !cb ? ' Los equipos no tienen costo registrado, así que su ganancia real es menor.' : ''}${avisa}`, filas: [fila('Ingresos de licencias', cop(a)), fila('Costo de licencias', cop(ca)), fila('Ingresos de equipos', cop(b)), fila('Costo de equipos', cop(cb))], enlaces: FIN };
}

// Igual que "¿Cuánto deja cada pantalla al mes?" (client: dashboard/pulso.js)
async function porPantalla() {
  const [{ t }, { pantallas: p }] = await Promise.all([mesesPedidos(''), enCache('operacion', () => indicadoresOperacion())]);
  const [i, c] = partes(t).licencias;
  if (!p.ocupadas || !i) return { texto: 'Se necesitan ventas y pantallas ocupadas para calcularlo.', enlaces: FIN };
  const ing = Math.round(i / 12 / p.ocupadas), cos = Math.round(c / 12 / p.ocupadas);
  return { texto: `Cada pantalla ocupada deja ${signo(ing - cos)} al mes, antes de gastos fijos. Es el promedio de los últimos 12 meses, hasta hoy.`, filas: [fila('Ingreso por pantalla', cop(ing)), fila('Costo por pantalla ocupada', cop(cos)), fila('Pantallas ocupadas', `${p.ocupadas}${p.libres ? `, y ${n(p.libres, 'libre incluida', 'libres incluidas')} en el costo` : ''}`)], enlaces: FIN };
}

// ── Lo que todavía no consulta ── Es mejor decirlo que contestar otra cosa.
// Cuando se agregue la consulta, se quita de aquí. [patrón, qué es, enlace]
const PENDIENTES = [
  [/^(chiki )?(por favor )?(traduc\w*|public(a|ame|ar|alo)\b|(cuenta|di|echa)(me)? (un )?chiste)/, null, null, 'Eso no lo hago: yo solo respondo sobre tu negocio y el soporte a tus clientes.'],
  [/^(chiki )?(por favor )?(imprim\w*|((haz|hac|gener|cre|sac|arm|elabor)\w*|dame|necesito|quiero) (una? |la )?(factura|cotizacion|cuenta de cobro))\b/, null, null, 'No imprimo ni hago facturas. Sí te preparo el comprobante de pago: dime, por ejemplo, "genera el comprobante de Ana".'],
  [/\b(a como|cuanto|precio|valor)\b.*\b(dolar|trm)\b(?!.*\b(recarg\w*|promedio|compr\w*|pag\w*))(?<!\b(recarg\w*|promedio|compr\w*|pag\w*|deb\w*)\b.*)/, 'el precio del dólar de hoy', null],
  [/^(chiki )?(por favor )?(exporta\w*|descarga\w*|baja\w*|manda\w*|envia\w*|pasa\w*|comparte\w*)\b.*\b((por|al) whatsapp|al correo|por correo|pdf|word)\b(?!.*\bmensaje\b)/, null, null, 'No envío listas ni las hago en PDF. Sí te las doy en Excel: dime, por ejemplo, "los vencidos en Excel".'],
];
const pendiente = (t) => PENDIENTES.find(([re]) => re.test(t)) || null;
function porAprender(texto) {
  const [, que, enlaces, frase] = pendiente(plano(texto)) || [null, 'eso', null];
  if (frase) return { texto: frase, sugerencias: ['¿Qué tengo que hacer hoy?', '¿Quiénes están vencidos?'], enlaces: [] };
  return { texto: `Todavía no consulto ${que}, y prefiero decírtelo antes que darte otro dato.`, enlaces: enlaces || [] };
}

// Qué consulta de este archivo pide el mensaje; null si ninguna
function moduloDe(t) {
  const dice = (re) => re.test(t);
  if (pendiente(t)) return 'por_aprender';
  const margenes = dice(/\b(margen(es)?|rentabilidad|utilidad(es)?)\b/), deja = margenes || dice(/\b(deja|dejan|rentables?|ganancia|gano mas|gana mas)\b/);
  const equipo = dice(/\b(equipos?|fire ?(tv|stick)?|tv ?box|onn|aparatos?|dispositivos?|televisor(es)?)\b/), vende = dice(/\b(vend\w*|ventas?|garantias?|vencen?)\b/);
  if (dice(/\brecargas?\b/) && dice(/\b(ultim\w*|gast\w*|pag\w*|medios?|cuantas|hice|hicimos|compre|dolar|trm|con que|invert\w*|cost(o|aron))\b/) && !dice(/\b(necesit\w*|proxim\w*|falta\w*|alcanz\w*|voy a|tendre)\b/)) return 'recargas_hechas';
  if (dice(/\bcreditos?\b/) && dice(/\b(recargue|recargamos|recargad[oa]s?|recargan|compre|compramos|comprad[oa]s?)\b/) && !dice(/\b(necesit\w*|proxim\w*|falta\w*|alcanz\w*|voy a|tendre)\b/)) return 'recargas_hechas';
  if (dice(/\b(dolar|trm)\b/) && !dice(/\b(deb\w*|client\w*|entr\w*|pantalla|precio)\b/)) return 'recargas_hechas';
  if (dice(/\blicencias?\b/) && equipo && dice(/\b(o|mas|entre|contra|vs|deja\w*)\b/)) return 'lineas';
  if (deja && dice(/\bplan(es)?\b/) && dice(/\b(que|cual|cuales|cada|por|margen|mejor|peor)\b/) && !dice(/\bclient\w*\b/)) return 'margen_planes';
  if (dice(/\bcuanto\b.*\b(deja|dejan|gano|queda)\b.*\bpantallas?\b/) || (margenes && dice(/\bpantallas?\b/))) return 'por_pantalla';
  if (dice(/\bbodega\b|\binventario\b|\breferencias?\b/) || (dice(/\bproveedor(es)?\b/) && !dice(/\b(cuentas?|recargas?|fallas?|deb\w*|creditos?)\b/) && (equipo || dice(/\bcompr\w*\b/)))) return vende && !dice(/\b(bodega|inventario)\b/) ? null : 'equipos';
  if (equipo && !vende && dice(/\b(cost\w*|cuesta\w*|valen?|precios?|invert\w*|guardad\w*|capital|proveedor\w*|quedan?|disponibles?|stock)\b|\b(gaste|gastado) en\b|\b(compre|compramos)\b|\bcuant[oa]s\b.*\bhay\b/) && !dice(/\bclient\w*|\bquien(es)?\b/)) return 'equipos';
  if (margenes && equipo && !vende) return 'equipos';
  if (margenes && !dice(/\b(client\w*|cuentas?)\b/)) return 'margen';
  return null;
}

const consultasModulos = { equipos, recargas_hechas: recargasHechas, margen_planes: margenPlanes, margen, lineas, por_pantalla: porPantalla, por_aprender: porAprender };
module.exports = { pendiente, consultasModulos, moduloDe };
