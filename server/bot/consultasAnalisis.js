// Lo que muestran Análisis de Bajas, Fallas y Soporte y Análisis Financiero y no
// tenía consulta propia. Solo leen, con las cuentas y los períodos de cada página.
const { analisisRetencion } = require('../services/retencion');
const { analisisFinanciero } = require('../services/finanzas');
const { bajasConVentas } = require('../services/analisisBajas');
const { calcularDashboardBi } = require('../services/dashboardBi');
const { fallasCuenta } = require('../services/fallasCuenta');
const { planFinanciero } = require('../services/planFinanciero');
const { enCache } = require('../utils/cacheDashboard');
const { mesesCorridos } = require('../utils/corridos');
const { todayStr } = require('../utils/dateUtils');
const { periodoDe, mesesHastaHoy, anioHastaHoy, enPeriodo, nombreMes, tipoFallaDe } = require('./entidades');
const { nClientes } = require('./clientes');
const { plano, cop, dias, recortar, ruta } = require('./texto');

const n = (k, uno, varios) => `${k} ${k === 1 ? uno : varios}`;
const pct = (v) => (v == null ? 'sin datos' : `${String(Math.round(v * 10) / 10).replace('.', ',')}%`);
const parte = (a, b) => pct(b > 0 ? (a / b) * 100 : null);
const signo = (v) => `${v < 0 ? '-' : ''}${cop(Math.abs(v))}`;
const fila = (titulo, detalle, a) => ({ titulo, detalle, a });
const enlace = (texto, a) => [{ texto, a }];
const suma = (l, f) => l.reduce((s, x) => s + f(x), 0);
const mayus = (t) => t[0].toUpperCase() + t.slice(1);
const cuandoEs = (p) => (p.tipo === 'dias' ? p.nombre : `en ${p.nombre}`);
const entre = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
const agrupar = (l, clave) => { const m = new Map(); for (const x of l) { const k = clave(x); if (!m.has(k)) m.set(k, []); m.get(k).push(x); } return [...m]; };
const oUnAnio = (texto, unAnio) => { const p = periodoDe(texto); return p.dicho ? p : unAnio(); };

const bi = () => enCache('bi', calcularDashboardBi);
const plan = () => enCache('plan-financiero', () => planFinanciero());
const FINANCIERO = enlace('Abrir Análisis Financiero', '/admin/analisis-financiero');

// ── Bajas ──
const DE_BAJAS = enlace('Abrir Análisis de Bajas', '/admin/analisis-bajas');
const filaBaja = (b, detalle) => fila(b.nombre || b.nickname || 'Sin nombre', [b.fechaBaja, detalle].filter(Boolean).join(' · '), ruta(b.customerId));
const recientes = (l) => [...l].sort((a, b) => (a.fechaBaja < b.fechaBaja ? 1 : -1));

async function bajasAnalisis(texto) {
  const t = plano(texto), dice = (re) => re.test(t), total = dice(/\b(en total|total de bajas|en la historia|historic\w*)\b/) && !periodoDe(texto).dicho;
  const p = total ? { tipo: 'todo', desde: '0000-01', hasta: '9999-12', nombre: 'todo el historial' } : oUnAnio(texto, mesesHastaHoy), en = cuandoEs(p);
  const l = recientes((await bajasConVentas()).filter(b => b.fechaBaja && b.categoria !== 'cambio_cuenta' && enPeriodo(p, b.fechaBaja)));
  if (!l.length) return { texto: `No hay bajas registradas ${en}.`, enlaces: DE_BAJAS };
  const cuantas = n(l.length, 'baja', 'bajas');

  if (dice(/\bdev(olvi|oluci)\w*\b/)) {
    const d = l.filter(b => b.devolucion);
    return { texto: `${d.length ? n(d.length, 'cliente devolvió', 'clientes devolvieron') : 'Nadie devolvió'} el equipo, de ${cuantas} ${en}.`, ...recortar(d.map(b => filaBaja(b, 'devolvió el equipo'))), enlaces: DE_BAJAS };
  }
  if (dice(/\b(volvi\w*|regres\w*|recuper\w*)\b/)) {
    const v = l.filter(b => b.recuperado);
    if (dice(/\bmotivos?\b/)) {
      const g = agrupar(l, b => b.categoriaNombre).map(([k, x]) => ({ k, b: x.length, v: x.filter(y => y.recuperado).length })).sort((a, b) => b.v / b.b - a.v / a.b || b.b - a.b);
      return { texto: v.length ? `El motivo que más se recupera es "${g[0].k}": ${n(g[0].v, 'volvió', 'volvieron')} de ${g[0].b}, ${en}.${g[0].b < 5 ? ' Son pocos casos: tómalo como una pista.' : ''}` : `Ninguno de los que se fueron ${en} ha vuelto.`, ...recortar(g.map(x => fila(x.k, `${x.v} de ${x.b} · ${parte(x.v, x.b)}`))), enlaces: DE_BAJAS };
    }
    return { texto: v.length ? `${v.length === 1 ? 'Volvió 1 cliente' : `Volvieron ${v.length}`}, el ${parte(v.length, l.length)} de ${cuantas} ${en}.` : `Ninguno ha vuelto, de ${cuantas} ${en}.`, ...recortar(v.map(b => filaBaja(b, `volvió el ${b.fechaRegreso}`))), enlaces: DE_BAJAS, sugerencias: ['¿A quién puedo recuperar?'] };
  }
  if (dice(/\btipos? de cliente\b|\b(dedicad|compartid)[oa]s?\b/)) {
    const g = agrupar(l, b => b.tipoCliente).sort((a, b) => b[1].length - a[1].length), empate = g.filter(x => x[1].length === g[0][1].length).length;
    return { texto: `${mayus(en)} ${empate > 1 ? `hay ${empate} tipos de cliente empatados, con ${n(g[0][1].length, 'baja', 'bajas')} cada uno` : `el tipo de cliente con más bajas es "${g[0][0]}": ${g[0][1].length} de ${l.length}`}. Es el total de bajas: un tipo con más clientes también tiene más.`, ...recortar(g.map(([k, x]) => fila(k, `${n(x.length, 'baja', 'bajas')} · ${parte(x.length, l.length)}`))), enlaces: DE_BAJAS };
  }
  if (dice(/\bsin motivo\b|\bno (tienen?|dijeron|dieron) (el )?motivo\b/)) {
    const s = l.filter(b => b.categoria === 'sin_motivo');
    return { texto: s.length ? `${s.length} de ${cuantas} ${en} no ${s.length === 1 ? 'tiene' : 'tienen'} el motivo escrito. Escríbelo en Bajas para saber por qué se van.` : `Las ${cuantas} ${en} tienen motivo escrito.`, ...recortar(s.map(b => filaBaja(b))), enlaces: enlace('Abrir Bajas', '/admin/bajas') };
  }
  if (dice(/\bpantallas?\b/)) return { texto: `${mayus(en)} se perdieron ${n(suma(l, b => b.pantallas), 'pantalla', 'pantallas')}, en ${cuantas}.`, ...recortar(l.map(b => filaBaja(b, n(b.pantallas, 'pantalla', 'pantallas')))), enlaces: DE_BAJAS };
  const anios = agrupar(l, b => b.fechaBaja.slice(0, 4)).sort((a, b) => b[0].localeCompare(a[0]));
  return { texto: `Hay ${cuantas} ${total ? 'en todo el historial' : en}, sin contar cambios de cuenta.`, ...recortar(anios.map(([a, x]) => fila(a, n(x.length, 'baja', 'bajas')))), enlaces: DE_BAJAS };
}

// Reglas de client: pages/admin/fallas/resumen.js (bajasTrasFalla)
const DIAS_BAJA = 30;
async function bajasTrasFalla(texto) {
  const { fallas, bajas, hoy } = await fallasCuenta(), p = oUnAnio(texto, anioHastaHoy), en = cuandoEs(p), enlaces = enlace('Abrir Fallas y Soporte', '/admin/fallas');
  const l = bajas.filter(b => b.fechaBaja <= hoy && enPeriodo(p, b.fechaBaja)), propias = fallas.filter(f => f.origen !== 'cliente' || !f.idPantalla);
  if (!l.length) return { texto: `No hay bajas registradas ${en}.`, enlaces };
  const tras = recientes(l.flatMap((b) => {
    const f = b.customerId && propias.filter(x => x.clientes.includes(b.customerId) && x.fecha <= b.fechaBaja && entre(x.fecha, b.fechaBaja) <= DIAS_BAJA).sort((x, y) => (x.fecha < y.fecha ? 1 : -1))[0];
    return f ? [{ ...b, f, d: entre(f.fecha, b.fechaBaja) }] : [];
  }));
  const motivo = l.filter(b => b.clave === 'senal' || b.clave === 'soporte' || /\bfall(a|as|aba)\b/.test(plano(b.motivo))).length;
  return {
    texto: `${tras.length ? `${tras.length} de ${n(l.length, 'baja', 'bajas')} ${en} ${tras.length === 1 ? 'llegó' : 'llegaron'}` : `Ninguna de las ${n(l.length, 'baja', 'bajas')} ${en} llegó`} hasta ${DIAS_BAJA} días después de una falla del servicio.${tras.length ? ' Que pasara después no prueba que se fueran por eso.' : ''} ${motivo ? `${motivo === 1 ? '1 dijo' : `${motivo} dijeron`} que se iba${motivo === 1 ? '' : 'n'} por fallas o por la atención.` : 'Nadie dio las fallas ni la atención como motivo.'}`,
    ...recortar(tras.map(b => fila(b.cliente || 'Sin nombre', `${b.f.tipo}; se fue ${b.d === 0 ? 'el mismo día' : `${dias(b.d)} después`}`, ruta(b.customerId)))), enlaces,
  };
}

// Movimiento de los últimos 12 meses terminados y, aparte, cómo va el que está en curso, como en la vista para inversionistas
async function abandono() {
  const { movimientos } = await analisisRetencion({}), m = movimientos.filter(x => !x.parcial), va = movimientos.find(x => x.parcial), enlaces = enlace('Abrir Análisis Retención', '/admin/retencion'), l = m.slice(-12);
  const base = suma(m.slice(-13, -1).slice(-l.length), x => x.conServicio), van = suma(m.length > 12 ? l : m.slice(1), x => x.seVan);
  if (!base) return { texto: 'Aún no hay suficientes meses para medir cuántos clientes se van.', enlaces };
  return { texto: `Cada mes se va en promedio el ${pct((van / base) * 100)} de los clientes. En ${n(l.length, 'mes', 'meses')} ya terminados ${suma(l, x => x.llegan) === 1 ? 'llegó 1' : `llegaron ${suma(l, x => x.llegan)}`} y se ${suma(l, x => x.seVan) === 1 ? 'fue 1' : `fueron ${suma(l, x => x.seVan)}`}. ${va ? `En ${nombreMes(va.mes)}, hasta hoy, ${va.llegan === 1 ? 'llegó 1' : `llegaron ${va.llegan}`} y ${va.seVan === 1 ? 'no ha renovado 1' : `no han renovado ${va.seVan}`}. ` : ''}Cuenta solo a quienes tienen activación registrada.`, ...recortar([...l, ...(va ? [va] : [])].reverse().map(x => fila(mayus(nombreMes(x.mes)), `llegaron ${x.llegan}, se fueron ${x.seVan}${x.parcial ? ' · en curso' : ''}`))), enlaces };
}

// ── Fallas ──
const DE_FALLAS = enlace('Abrir Fallas y Soporte', '/admin/fallas');
const MUCHAS = 3, VENTANA = 90;
const veces = (l) => new Set(l.map(f => `${f.cuentaId}|${f.fecha}`)).size; // varios reportes de una cuenta el mismo día son una falla
async function fallasQuien(texto) {
  const t = plano(texto), dice = (re) => re.test(t), { fallas, pantallas } = await fallasCuenta(), hoy = todayStr();
  if (dice(/\bcambiar\b|\bproblematic\w*\b|\bmuchas fallas\b/)) {
    const g = agrupar(fallas.filter(f => f.origen === 'cuenta' && entre(f.fecha, hoy) < VENTANA), f => f.cuentaId).map(([k, l]) => ({ k, v: veces(l), a: l.filter(f => !f.solucionada).length })).sort((a, b) => b.v - a.v), malas = g.filter(x => x.v >= MUCHAS);
    return { texto: malas.length ? `Conviene cambiar o reclamar ${malas.length === 1 ? 'esta cuenta' : `estas ${malas.length} cuentas`}: ${malas.length === 1 ? 'tuvo' : 'tuvieron'} ${MUCHAS} fallas o más en ${VENTANA} días por culpa de la cuenta.` : `Ninguna cuenta llega a ${MUCHAS} fallas en ${VENTANA} días por culpa de la cuenta.${g.length ? ' Estas son las que más tuvieron:' : ''}`, ...recortar((malas.length ? malas : g).map(x => fila(`Cuenta ${x.k}`, `${n(x.v, 'falla', 'fallas')}${x.a ? `, ${x.a} sin solucionar` : ''}`))), enlaces: DE_FALLAS };
  }
  if (dice(/\b(afectad\w*|sin servicio|perjudicad\w*)\b/)) {
    const l = fallas.filter(f => !f.solucionada);
    if (!l.length) return { texto: 'No hay fallas abiertas, así que no hay clientes afectados.', enlaces: DE_FALLAS };
    const cuentas = new Map(), sueltas = new Map();
    for (const f of l) if (f.idPantalla) sueltas.set(f.idPantalla, f); else cuentas.set(f.cuentaId, Math.max(cuentas.get(f.cuentaId) || 0, f.pantallas));
    const total = suma([...cuentas.values()], x => x) + suma([...sueltas.values()], f => (cuentas.has(f.cuentaId) ? 0 : f.pantallas));
    const quienes = new Set(l.flatMap(f => (f.idPantalla ? [f.customerId] : f.clientes.length ? f.clientes : pantallas.filter(p => p.cuentaId === f.cuentaId).map(p => p.customerId))).filter(Boolean));
    return { texto: `${n(total, 'pantalla afectada', 'pantallas afectadas')} por ${n(l.length, 'falla abierta', 'fallas abiertas')}, de ${nClientes(quienes.size)}.`, ...recortar(l.map(f => fila(f.cliente || `Cuenta ${f.cuentaId}, completa`, `${f.tipo} · desde ${f.fecha}`, ruta(f.customerId)))), enlaces: DE_FALLAS };
  }
  const p = oUnAnio(texto, anioHastaHoy), en = cuandoEs(p), g = agrupar(fallas.filter(f => f.customerId && enPeriodo(p, f.fecha)), f => f.customerId).map(([id, l]) => ({ id, l, a: l.filter(f => !f.solucionada).length })).sort((a, b) => b.l.length - a.l.length);
  if (!g.length) return { texto: `Ningún cliente ha reportado fallas ${en}. Las registradas son de cuentas completas o no hay.`, enlaces: DE_FALLAS };
  const empate = g.filter(x => x.l.length === g[0].l.length).length;
  return { texto: `${mayus(en)} ${empate > 1 ? `hay ${empate} clientes empatados con ${n(g[0].l.length, 'reporte', 'reportes')}` : `quien más ha reportado fallas es ${g[0].l[0].cliente || g[0].id}, con ${n(g[0].l.length, 'reporte', 'reportes')}`}.`, ...recortar(g.map(x => fila(x.l[0].cliente || x.id, `${n(x.l.length, 'reporte', 'reportes')}${x.a ? `, ${x.a} sin solucionar` : ''}`, ruta(x.id)))), enlaces: DE_FALLAS };
}

// Una por una: qué pasó, por qué y qué se hizo
async function fallasDe(texto) {
  const { codigosDe } = require('./reglas'); // reglas.js también usa este archivo
  const { fallas } = await fallasCuenta(), { cuentas, pantallas } = await codigosDe(texto), de = [...pantallas, ...cuentas], tipo = tipoFallaDe(texto), p = periodoDe(texto), t = plano(texto);
  let l = fallas.filter(f => (!p.dicho || enPeriodo(p, f.fecha)) && (!tipo || f.tipo === tipo) && (!de.length || (pantallas.length ? pantallas.includes(f.idPantalla) || (!f.idPantalla && pantallas.some(x => x.startsWith(`${f.cuentaId}-`))) : cuentas.includes(f.cuentaId))));
  const donde = `${tipo ? ` de "${tipo}"` : ''}${de.length ? ` en ${de.join(', ')}` : ''}${p.dicho ? ` ${cuandoEs(p)}` : ''}`;
  if (/\bsin causa\b/.test(t)) l = l.filter(f => !f.causa);
  if (!l.length) return { texto: `No hay fallas registradas${donde}${/\bsin causa\b/.test(t) ? ' sin causa anotada' : ''}.`, enlaces: DE_FALLAS };
  const abierta = l.find(f => !f.solucionada), arreglada = l.find(f => f.solucionada);
  const frase = /\bsin causa\b/.test(t) ? `${n(l.length, 'falla no tiene', 'fallas no tienen')} causa anotada${donde}.`
    : /\bdesde cuando\b/.test(t) ? (abierta ? `La falla abierta${donde} es "${abierta.tipo}", desde el ${abierta.fecha}: ${dias(entre(abierta.fecha, todayStr()))}.` : `No hay fallas abiertas${donde}. La última fue el ${l[0].fecha} y se arregló el ${l[0].solucionada}.`)
      : arreglada ? `La última falla arreglada${donde} fue "${arreglada.tipo}", del ${arreglada.fecha}: ${arreglada.solucion ? `se solucionó así: ${arreglada.solucion}` : 'no quedó escrito qué se hizo'}${arreglada.causa ? `. Causa: ${arreglada.causa}` : ''}.` : `${n(l.length, 'falla sigue abierta', 'fallas siguen abiertas')}${donde}: aún no hay solución escrita.`;
  return { texto: frase, ...recortar(l.map(f => fila(`${f.fecha} · ${f.cliente || `Cuenta ${f.cuentaId}`}`, [f.tipo, f.solucionada ? `arreglada el ${f.solucionada}` : 'sin arreglar', f.causa, f.solucion].filter(Boolean).join(' · '), ruta(f.customerId)))), enlaces: DE_FALLAS };
}

// ── Finanzas ──
const CAMPOS = ['ingLicencias', 'ingEquipos', 'recargas', 'impuesto', 'costoEquipos', 'ingresos', 'costos', 'ganancia'];
// Los meses hasta hoy, con el que va en curso (utils/corridos.js)
const hastaHoy = async () => mesesCorridos((await analisisFinanciero({})).serie, CAMPOS, todayStr().slice(0, 7));
const total = (l) => Object.fromEntries(CAMPOS.map(k => [k, suma(l, m => m[k])]));
const cambio = (a, b) => (b > 0 ? `${pct(Math.abs(((a - b) / b) * 100))} ${a >= b ? 'más' : 'menos'}` : null);

// Desde el primer registro: total, año por año, o el resumen de 12 meses
async function resultados(texto) {
  const t = plano(texto), f = await analisisFinanciero({});
  if (!f.serie.length) return { texto: 'Aún no hay movimientos registrados.', enlaces: FINANCIERO };
  if (/\bestado de resultados\b|\bebitda\b|\bultimos (12|doce) meses\b/.test(t)) {
    const l = await hastaHoy(), a = total(l.slice(-12)), b = l.length >= 24 ? total(l.slice(-24, -12)) : null, c = b && cambio(a.ingresos, b.ingresos);
    if (!l.length) return { texto: 'Aún no hay movimientos para resumir.', enlaces: FINANCIERO };
    return { texto: `En los últimos ${n(Math.min(12, l.length), 'mes', 'meses')}, hasta hoy, entraron ${cop(a.ingresos)} y la ganancia fue ${signo(a.ganancia)} (margen de ${parte(a.ganancia, a.ingresos)}), antes de gastos fijos.${c ? ` Son ${c} ingresos que en los 12 meses anteriores.` : ''}`,
      ...recortar([fila('Licencias', cop(a.ingLicencias)), fila('Equipos', cop(a.ingEquipos)), fila('Recargas', cop(a.recargas)), fila('Impuesto 4x1000', cop(a.impuesto)), fila('Equipos vendidos, costo', cop(a.costoEquipos)), fila('Ganancia (EBITDA)', signo(a.ganancia))]), enlaces: FINANCIERO };
  }
  const x = f.totales, desde = nombreMes(f.serie[0].mes);
  return { texto: `Desde ${desde} han entrado ${cop(x.ingresos)}, costaron ${cop(x.costos)} y quedaron ${signo(x.ganancia)}, antes de gastos fijos. Incluye el mes en curso.`, ...recortar([...f.anual].reverse().map(a => fila(a.parcial ? `${a.anio}, hasta hoy` : a.anio, `ganancia ${signo(a.ganancia)} · ingresos ${cop(a.ingresos)}`))), enlaces: FINANCIERO };
}

async function costos(texto) {
  const p = periodoDe(texto), todos = (await analisisFinanciero({})).serie, l = p.dicho && p.tipo !== 'dias' ? todos.filter(m => enPeriodo(p, m.mes)) : (await hastaHoy()).slice(-12);
  const en = p.dicho && p.tipo !== 'dias' ? cuandoEs(p) : `en los últimos ${n(l.length, 'mes', 'meses')}, hasta hoy,`;
  if (!l.length || !suma(l, m => m.costos)) return { texto: `No hay costos registrados ${en}.`, enlaces: FINANCIERO };
  const a = total(l), g = [['Recargas de créditos', a.recargas], ['Equipos que vendiste', a.costoEquipos], ['Impuesto 4x1000', a.impuesto]].filter(x => x[1]).sort((x, y) => y[1] - x[1]);
  return { texto: `${mayus(en)} gastaste ${cop(a.costos)}. Lo que más pesa: ${g[0][0].toLowerCase()}, con el ${parte(g[0][1], a.costos)}. No incluye los gastos fijos, como internet o sueldos.${p.tipo === 'dias' ? ' Los costos se guardan por mes: no los separé por días.' : ''}`, ...recortar(g.map(([k, v]) => fila(k, `${cop(v)} · ${parte(v, a.costos)}`))), enlaces: FINANCIERO, sugerencias: ['¿Cuáles son mis gastos fijos?'] };
}

// Lo que de verdad queda, como en Gastos y Metas
async function queda(texto) {
  const { meses } = await plan(), enlaces = enlace('Abrir Gastos y Metas', '/admin/gastos-y-metas'), p = periodoDe(texto), porMes = p.dicho && p.tipo !== 'dias' && p.tipo !== 'todo';
  if (!meses.length) return { texto: 'No has registrado gastos fijos, así que no sé cuánto te queda después de ellos. Regístralos en Gastos y Metas.', enlaces, sugerencias: ['¿Cuánto gané el mes pasado?'] };
  const cerrados = meses.filter(m => !m.parcial), l = porMes ? meses.filter(m => enPeriodo(p, m.mes)) : (cerrados.length ? cerrados : meses).slice(-1);
  if (!l.length) return { texto: `No tengo gastos fijos registrados ${cuandoEs(p)}: empiezan en ${nombreMes(meses[0].mes)}.`, enlaces };
  const va = porMes ? null : meses.find(m => m.parcial && m !== l[0]);
  const g = suma(l, m => m.gastos), real = suma(l, m => m.real), abierto = l.some(m => m.parcial);
  return { texto: `${mayus(porMes ? cuandoEs(p) : `en ${nombreMes(l[0].mes)}`)} te quedaron ${signo(real)} después de recargas, equipos y gastos fijos.${abierto ? ' El mes en curso no ha cerrado: tiene los ingresos hasta hoy y los gastos del mes completo.' : ''}${porMes && p.tipo === 'anio' && l[0].mes.slice(5) !== '01' ? ` Cuento desde ${nombreMes(l[0].mes)}.` : ''}${va ? ` En ${nombreMes(va.mes)}, hasta hoy, van ${signo(va.real)}, con los gastos del mes completo.` : ''}`,
    ...recortar(l.length > 1 ? [...l].reverse().map(m => fila(mayus(nombreMes(m.mes)), signo(m.real))) : [fila('Ganancia antes de gastos', signo(suma(l, m => m.ganancia))), fila('Gastos fijos', cop(g))]), enlaces };
}

async function recurrente(texto) {
  const { kpis: k, porMes, mrrPorTipoPlan: planes } = await bi(), l = porMes.filter(m => m.mrr > 0);
  if (!l.length || !k.mrrActual) return { texto: 'Aún no hay pagos suficientes para medir el ingreso recurrente.', enlaces: FINANCIERO };
  if (/\bplan(es)?\b/.test(plano(texto))) return { texto: `El plan que más sostiene el ingreso recurrente es ${planes[0].plan}, con el ${pct(planes[0].pct)} de todo el historial.`, ...recortar(planes.map(x => fila(x.plan, pct(x.pct)))), enlaces: FINANCIERO };
  const c = k.crecimientoMrrMomPct, r = k.momentumMrrPct, dir = (v, sube, baja) => `${v >= 0 ? sube : baja} ${pct(Math.abs(v))}`;
  return {
    texto: `Tu ingreso recurrente es de ${cop(k.mrrActual)} en el último mes, hasta hoy${c == null ? '' : c === 0 ? ', igual que el mes anterior' : `: ${dir(c, 'subió', 'bajó')} frente al mes anterior, al mismo día`}.${r == null ? '' : ` En los últimos 3 meses ${r === 0 ? 'se mantiene igual' : dir(r, 'crece', 'baja')} frente a los 3 anteriores.`} Es lo que deja cada pago, repartido en los meses de su plan.`,
    ...recortar([fila('Proyección a un año', cop(k.arrActual)), ...l.slice(-5).reverse().map(m => fila(mayus(nombreMes(m.mes)), `${cop(m.mrr)}${m.parcial ? ' · en curso' : ''}`))]), enlaces: FINANCIERO,
  };
}

async function valorCliente() {
  const { ltv: v } = await bi();
  if (!v.numClientes) return { texto: 'Aún no hay clientes con activación y pagos registrados para medir cuánto valen.', enlaces: FINANCIERO };
  return { texto: `Un cliente te deja en promedio ${cop(v.ltvPromedio)} en licencias mientras dura contigo, cerca de ${cop(v.arpuMensualLtv)} al mes. Es el promedio de ${nClientes(v.numClientes)} con activación registrada.`, filas: [fila('Tiempo pagando', `${String(v.vidaPromedioMeses).replace('.', ',')} meses en promedio`), fila('La mitad ha pagado hasta', cop(v.percentiles.p50)), fila('El que más ha pagado', cop(v.percentiles.max))], enlaces: FINANCIERO };
}

async function enRiesgo() {
  const { clientesEnRiesgo: l, clientesEnRiesgoResumen: r, ltv } = await bi();
  if (!r.total) return { texto: 'No hay clientes vencidos ni por vencer: hoy no hay ingresos en riesgo.', enlaces: FINANCIERO };
  return { texto: `${n(r.total, 'cliente está', 'clientes están')} en riesgo de no renovar: ${n(r.vencidos, 'vencido', 'vencidos')} y ${r.porVencer} por vencer. En toda su historia han pagado ${cop(ltv.valorEnRiesgo)}. No es una deuda: es lo que valen para ti.`, ...recortar(l.map(c => fila(c.nombre, `${c.alerta === 'VENCIDO' ? 'vencido' : 'por vencer'} · ha pagado ${cop(c.ltvHistorico)}`, ruta(c.customerId)))), enlaces: FINANCIERO, sugerencias: ['¿Qué tengo que hacer hoy?'] };
}

async function dependencia() {
  const { concentracion: c } = await analisisFinanciero({});
  if (!c.curva.length) return { texto: 'Hay muy pocos clientes con pagos para medir de cuántos dependes.', enlaces: FINANCIERO };
  const veinte = c.curva[1], mitad = c.curva.find(x => x.pctIngresos >= 50);
  return { texto: `El 20% de tus clientes (${veinte.clientes} de ${c.clientes}) trae el ${pct(veinte.pctIngresos)} de lo que entra. ${mitad ? `La mitad del ingreso viene de cerca de ${nClientes(mitad.clientes)}.` : ''} Cuenta licencias y equipos de todo el historial.`, ...recortar(c.curva.slice(0, 5).map(x => fila(`${x.pctClientes}% de los clientes`, `${pct(x.pctIngresos)} del ingreso`))), enlaces: FINANCIERO, sugerencias: ['¿Cuáles son mis mejores clientes?'] };
}

async function retorno() {
  const { retorno: r, totales: x } = await analisisFinanciero({});
  if (r.porPeso == null) return { texto: 'No hay costos registrados, así que no puedo decir cuánto ganas por cada peso.', enlaces: FINANCIERO };
  const v = `$${String(Math.abs(r.porPeso)).replace('.', ',')}`;
  return { texto: `Por cada $1 que has gastado en recargas y equipos ${r.porPeso >= 0 ? `has ganado ${v}` : `has perdido ${v}`}, antes de gastos fijos. Es de todo el historial.${r.siempreEnVerde ? ' La ganancia acumulada nunca ha estado en rojo.' : r.recuperacion ? ` Desde ${nombreMes(r.recuperacion)} la ganancia acumulada está en verde.` : ''}`, filas: [fila('Gastado', cop(x.costos)), fila('Ganancia', signo(x.ganancia))], enlaces: FINANCIERO };
}

async function adelantado() {
  const { distribuido: d } = await analisisFinanciero({});
  return { texto: d.porServir ? `Ya te pagaron ${cop(d.porServir)} por meses que faltan por dar${d.hasta ? `, hasta ${nombreMes(d.hasta)}` : ''}. Esa plata ya entró: la usarás para servir los planes de varios meses.` : 'No hay pagos adelantados: nadie ha pagado meses que falten por dar.', enlaces: FINANCIERO };
}

// Qué consulta de este archivo pide el mensaje; null si ninguna
function analisisDe(t, { esCliente = false } = {}) {
  if (esCliente) return null;
  const dice = (re) => re.test(t);
  const baja = dice(/\b(bajas?|cancelaci\w*|cancelaron|se (fueron|van|han ido|retiraron)|perdidos)\b/), falla = dice(/\b(fallas?|fallan|falla(do|ndo)|danos?)\b/);
  if ((baja && falla && !dice(/\bpor (que|fallas? (de|del) )\b/)) && dice(/\b(por|despues|tras|a causa|culpa)\b/)) return 'bajas_tras_falla';
  if (dice(/\bdevolv\w*\b.*\bequipos?\b|\bequipos?\b.*\bdevolv\w*\b|\bdevoluci\w*\b/)) return 'bajas_analisis';
  if (dice(/\b(que|cual) motivo\b.*\b(recuper\w*|vuelv\w*|volvi\w*)\b/)) return 'bajas_analisis';
  if (dice(/\bcuant[oa]s\b.*\b(volvieron|regresaron|han vuelto)\b/) && !dice(/\bofertas?\b/)) return 'bajas_analisis';
  if (dice(/\b(porcentaje|tasa|cuant[oa]s)\b.*\b(se (van?|fueron|pierden?)|abandon\w*|cancelan)\b.*\b(cada|al|por) mes\b|\bchurn\b|\babandono\b|\btasa de cancelacion\b/)) return 'abandono';
  if (baja && dice(/\btipos? de cliente\b|\b(dedicad|compartid)[oa]s?\b|\bsin motivo\b|\bno (tienen?|dijeron|dieron) (el )?motivo\b|\bpantallas?\b.*\bperd\w*\b|\bperd\w*\b.*\bpantallas?\b/)) return 'bajas_analisis';
  if (dice(/\bbajas?\b/) && dice(/\b(en total|total de bajas|historic\w*)\b/) && !dice(/\b(plata|ingreso|pantallas ocupadas)\b/)) return 'bajas_analisis';

  if (dice(/^(y )?(quien(es)?|cuant[oa]s|que clientes)\b.*\b(se (fue|fueron|retiraron)|bajas)\b/) && periodoDe(t).dicho && !dice(/\b(por|plan(es)?|motivos?|mas|durar\w*|plata|cada|vuelt\w*|ciudad|pais)\b/)) return 'bajas';

  if (falla && dice(/\b(client\w*|quien(es)?)\b.*\b(mas|report\w*|tienen)\b/) && dice(/\bmas\b/) && !dice(/\bcuentas?\b/)) return 'fallas_quien';
  if (dice(/\b(afectad\w*|perjudicad\w*)\b/) && dice(/\b(cuant[oa]s|quien(es)?|que|clientes?|pantallas?)\b/)) return 'fallas_quien';
  if (dice(/\bpantallas?\b.*\bsin servicio\b/)) return 'fallas_quien';
  if (falla && dice(/\bcuentas?\b/) && dice(/\b(cambiar|problematic\w*|muchas)\b/)) return 'fallas_quien';
  if (falla && dice(/\bsin causa\b|\bdesde cuando\b|\b(que solucion|cual fue la solucion|que se (le )?hizo|como se (arreglo|soluciono|resolvio))\b/)) return 'fallas_de';

  if (dice(/\bestado de resultados\b|\bebitda\b|\bganancias? acumuladas?\b|\b(ganancias?|ingresos|ventas) (por|cada|ano por) ano\b/) || (dice(/\b(gana(do|mos)|ganancia|vendido|facturado|entrado)\b/) && dice(/\b(en total|en toda la historia|desde (el inicio|siempre|que empece))\b/))) return 'resultados';
  if (dice(/\bdespues de (los )?gastos\b|\bganancia (real|neta)\b|\b(quedo|queda|quedaron) (limpi[oa]s?|libres?|net[oa]s?)\b(?!.*\bcostos\b)|\bgano (limpio|neto)\b/)) return 'queda';
  if (dice(/\bcuant[oa]\b.*\b(gaste|gastamos|he gastado|me costo)\b|\ben que se (van|fueron) los costos\b|\bcostos (del|de este|totales)\b|\bcuales son mis costos\b/) && !dice(/\b(recargas?|creditos?|fijos?|equipos?|fire|pantallas?|dolar(es)?|internet|sueldos?|publicidad|plan(es)?)\b/)) return 'costos';
  if (dice(/\b(mrr|arr|recurrentes?)\b|\b(aceler|fren)\w*\b.*\bventas\b|\bventas\b.*\b(aceler|fren)\w*\b|\b(ingreso|ingresos|venta|ventas) (anual|anuales) (proyectad\w*|estimad\w*|esperad\w*)\b|\bproyeccion (anual|a un ano)\b|^(estoy|estamos|el negocio esta) creciendo$/)) return 'recurrente';
  if (dice(/\bltv\b|\b(valor|vale|deja|dura y deja)\b.*\b(de )?(un|cada) cliente\b(?!.*\bpantalla)|\bcliente\b.*\b(toda su vida|vida util)\b|\bcuanto (me )?paga (cada|un) cliente (al|por) mes\b/)) return 'valor_cliente';
  if (dice(/\ben riesgo\b/) && !dice(/\bcaja\b/)) return 'en_riesgo';
  if (dice(/\bcuant[oa]s clientes\b.*\bdepend\w*\b|\bdepend\w*\b.*\bclientes?\b|\bque (parte|porcentaje) (del|de los|de mis) ingresos?\b.*\bclientes?\b|\bconcentracion\b/)) return 'dependencia';
  if (dice(/\bpor cada peso\b|\bretorno\b|\brecupere la inversion\b/)) return 'retorno';
  if (dice(/\b(pag\w*|cobr\w*|plata|ingres\w*)\b.*\b(adelantad[oa]s?|por adelantado|anticipad[oa]s?)\b|\bfalta\w* (por )?servir\b/)) return 'adelantado';
  if (dice(/\b(que|cual) plan\b.*\b(trae|deja|genera|aporta)\b.*\b(ingresos?|plata)\b/) && !dice(/\b(margen|ganancia)\b/)) return 'planes_vendidos';
  return null;
}

const consultasAnalisis = { bajas_analisis: bajasAnalisis, bajas_tras_falla: bajasTrasFalla, abandono, fallas_quien: fallasQuien, fallas_de: fallasDe, resultados, costos, queda, recurrente, valor_cliente: valorCliente, en_riesgo: enRiesgo, dependencia, retorno, adelantado };
module.exports = { consultasAnalisis, analisisDe };
