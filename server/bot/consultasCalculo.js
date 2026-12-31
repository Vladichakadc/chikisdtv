// Preguntas con una cuenta por hacer: semanas y días contra los anteriores,
// cuánto falta para un valor, qué pasa si cambia el precio y las ventas mes a
// mes. Dicen siempre con qué datos se hizo la cuenta.
const { VentaEquipo, Baja, FallaCuenta } = require('../models');
const { analisisFinanciero } = require('../services/finanzas');
const { planFinanciero } = require('../services/planFinanciero');
const { categoriaMotivo } = require('../utils/motivosBaja');
const { enCache } = require('../utils/cacheDashboard');
const { datos } = require('./perfiles');
const { periodoDe, enPeriodo, planDe, cifra, nombreMes, mesesHastaHoy } = require('./entidades');
const { columnas, indicador, avance, mesCorto } = require('./graficos');
const { plano, cop, dias, recortar } = require('./texto');

const n = (k, uno, varios) => `${k} ${k === 1 ? uno : varios}`;
const mayus = (t) => t[0].toUpperCase() + t.slice(1);
const pct = (v) => `${String(Math.round(v * 10) / 10).replace('.', ',')}%`;
const signo = (v) => `${v < 0 ? '-' : ''}${cop(Math.abs(v))}`;
const fila = (titulo, detalle) => ({ titulo, detalle });
const iso = (d) => d.toLocaleDateString('en-CA');
const mover = (d, k) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + k);

// ── El mes facturado y la fecha del pago ── Análisis Financiero usa el primero
// y Pagos la segunda. Cuando no dan igual, se dice cuál se usó.
async function notaMes(meses) {
  const { pagos } = await datos();
  const otro = meses.map(m => ({ m, v: pagos.filter(p => p.mes === m.mes).reduce((s, p) => s + p.monto, 0) })).find(({ m, v }) => Math.abs(v - m.ingLicencias) >= 1);
  return otro ? ` Uso el mes facturado, como Análisis Financiero. Por fecha de pago, ${nombreMes(otro.m.mes)} da ${cop(otro.v)} en licencias, como en Pagos.` : '';
}

// ── Semanas, quincenas y días ──
const COMPARA = /\b(compar\w*|contra|versus|vs|frente a|(mejor|peor|mas|menos)( est[ae] \w+)? que)\b/;
const pideFechas = (t) => COMPARA.test(t) && /\b(semanas?|quincenas?|hoy|ayer)\b/.test(t) && !/\b(vencen?|venceran|plan(es)?|cuentas?|renuevan)\b/.test(t);

// Los dos períodos. Si el de ahora no ha terminado, el anterior se corta en el
// mismo punto: tres días contra una semana entera siempre "baja"
function parDe(texto, hoy = new Date()) {
  const t = plano(texto), cero = mover(hoy, 0), r = (a, b, nombre) => ({ desde: iso(a), hasta: iso(b), nombre });
  // "la semana pasada contra la anterior" son las dos ya cerradas
  const cerradas = (u) => !new RegExp(`\\besta ${u}\\b`).test(t) && ((new RegExp(`\\b${u} pasada\\b`).test(t) && /\b(anterior|antepasada|previa|tras\w*|de antes)\b/.test(t)) || new RegExp(`^compar\\w* (?:las ventas de )?la ${u} (pasada|anterior)$`).test(t.replace(/[¿?!.]/g, '')));
  if (/\bsemanas?\b/.test(t) && !/\b(hoy|ayer)\b/.test(t)) {
    const lunes = mover(cero, -((cero.getDay() + 6) % 7)), k = (cero.getDay() + 6) % 7;
    if (cerradas('semana')) return { unidad: 'semana', a: r(mover(lunes, -7), mover(lunes, -1), 'la semana pasada'), b: r(mover(lunes, -14), mover(lunes, -8), 'la semana anterior a esa') };
    return { unidad: 'semana', cortada: k < 6 && (k ? 'de lunes a hoy' : 'solo el lunes'), a: r(lunes, cero, 'esta semana'), b: r(mover(lunes, -7), mover(lunes, k - 7), 'la semana pasada') };
  }
  if (/\bquincenas?\b/.test(t)) {
    const [y, m, d] = [cero.getFullYear(), cero.getMonth(), cero.getDate()], segunda = d > 15;
    const ini = (k) => { const q = y * 24 + m * 2 + (segunda ? 1 : 0) + k, mm = Math.floor(q / 2); return new Date(Math.floor(mm / 12), mm % 12, q % 2 ? 16 : 1); }, fin = (k) => mover(ini(k + 1), -1);
    if (cerradas('quincena')) return { unidad: 'quincena', a: r(ini(-1), fin(-1), 'la quincena pasada'), b: r(ini(-2), fin(-2), 'la quincena anterior a esa') };
    const van = Math.round((cero - ini(0)) / 86400000), corte = mover(ini(-1), van), tope = fin(-1);
    return { unidad: 'quincena', cortada: iso(cero) !== iso(fin(0)) && `los primeros ${dias(van + 1)}`, a: r(ini(0), cero, 'esta quincena'), b: r(ini(-1), corte < tope ? corte : tope, 'la quincena pasada') };
  }
  const base = /\bhoy\b/.test(t) || !/\b(anteayer|antier|antes de ayer)\b/.test(t) ? 0 : -1, antes = /\bsemana pasada\b/.test(t) ? 7 : 1;
  const nombre = (k) => ({ 0: 'hoy', '-1': 'ayer', '-2': 'anteayer', '-7': 'el mismo día de la semana pasada' })[k];
  return { unidad: 'dia', a: r(mover(cero, base), mover(cero, base), nombre(base)), b: r(mover(cero, base - antes), mover(cero, base - antes), nombre(base - antes)), enCurso: base === 0 };
}

async function movimientos(t) {
  if (/\bbajas?\b|\bse (fueron|retiraron)\b|\bcancel\w*\b/.test(t)) {
    const l = (await Baja.findAll({ attributes: ['fechaBaja', 'motivo'], raw: true })).filter(b => categoriaMotivo(b.motivo).clave !== 'cambio_cuenta');
    return { que: ['baja', 'bajas'], mal: true, l: l.map(b => ({ fecha: b.fechaBaja, v: 1 })), enlace: { texto: 'Abrir Bajas', a: '/admin/bajas' } };
  }
  if (/\b(fallas?|soporte|reportes)\b/.test(t)) return { que: ['falla', 'fallas'], mal: true, l: (await FallaCuenta.findAll({ attributes: ['fecha'], raw: true })).map(f => ({ fecha: f.fecha, v: 1 })), enlace: { texto: 'Abrir Fallas y Soporte', a: '/admin/fallas' } };
  const { pagos } = await datos(), equipos = await VentaEquipo.findAll({ attributes: ['fecha', 'precioVenta'], raw: true });
  return { dinero: true, l: [...pagos.map(p => ({ fecha: p.fecha, v: p.monto })), ...equipos.map(e => ({ fecha: e.fecha, v: Number(e.precioVenta) || 0, equipo: true }))], enlace: { texto: 'Abrir Pagos', a: '/admin/payments' } };
}

async function compararFechas(texto) {
  const p = parDe(texto), m = await movimientos(plano(texto)), en = (r) => m.l.filter(x => enPeriodo(r, x.fecha)), suma = (l) => l.reduce((s, x) => s + x.v, 0);
  const la = en(p.a), lb = en(p.b), a = suma(la), b = suma(lb), ver = (v) => (m.dinero ? cop(v) : n(v, ...m.que));
  const dif = a === b ? (a ? 'lo mismo que' : null) : `${ver(Math.abs(a - b))} ${a > b ? 'más' : 'menos'} que`;
  const texto1 = !a && !b ? `No hay ${m.dinero ? 'ventas' : m.que[1]} ni ${p.a.nombre} ni ${p.b.nombre}.`
    : `${mayus(p.a.nombre)} ${m.dinero ? 'entraron' : a === 1 ? 'hubo' : 'hubo'} ${ver(a)}, ${dif} ${p.b.nombre}${b && a !== b ? ` (${pct(Math.abs((a - b) / b) * 100)})` : ''}.`;
  // Las últimas seis semanas o los últimos siete días dan la perspectiva
  let grafico;
  const ultimo = new Date(`${p.a.desde}T12:00`);
  if (p.unidad !== 'quincena') {
    const paso = p.unidad === 'semana' ? 7 : 1, cuantas = p.unidad === 'semana' ? 6 : 7;
    grafico = columnas(Array.from({ length: cuantas }, (_, i) => { const d = mover(ultimo, (i - cuantas + 1) * paso), r = { desde: iso(d), hasta: iso(mover(d, paso - 1)) }, fin = i === cuantas - 1; return { nombre: paso === 7 ? `${d.getDate()} ${mesCorto(iso(d))}` : d.toLocaleDateString('es-CO', { weekday: 'short' }).slice(0, 3), titulo: paso === 7 ? `Semana del ${d.getDate()} de ${mesCorto(iso(d))}` : r.desde, valor: suma(en(r)), marcado: fin, parcial: fin && !!(p.cortada || p.enCurso) }; }), { dinero: !!m.dinero });
  }
  const detalle = (l, v) => (m.dinero ? `${cop(v)} en ${n(l.length, 'pago', 'pagos')}` : ver(v));
  return {
    texto: `${texto1}${p.cortada && (a || b) ? ` Comparé ${p.cortada} en las dos, porque ${p.a.nombre} no ha terminado.` : ''}${p.enCurso ? ' El día de hoy no ha terminado.' : ''}`,
    ...((a || b) && { indicador: indicador(mayus(p.a.nombre), a, b, p.b.nombre, { dinero: !!m.dinero, subirEsBueno: !m.mal }) }), grafico,
    filas: [[p.a, la, a], [p.b, lb, b]].map(([r, l, v]) => fila(`${mayus(r.nombre)}${r.desde === r.hasta ? '' : `, ${Number(r.desde.slice(8))} al ${Number(r.hasta.slice(8))} de ${mesCorto(r.hasta)}`}`, detalle(l, v))),
    enlaces: [m.enlace],
  };
}

// ── ¿Cuánto falta para…? ──
const NUMERO = '(\\d[\\d.,]*|un|una|dos|tres|cuatro|cinco|seis|medio)';
// "2 millones", "un millón y medio", "$1.500.000", "800 mil"
function valorDicho(texto) {
  const m = plano(texto).match(new RegExp(`(?:\\$ ?)?\\b${NUMERO} ?(millon(?:es)?|palos?|mil)?\\b( y medio)?(?! ?(?:%|por ciento|dias?|semanas?|meses|anos?|clientes?|pantallas?|pagos?))`));
  if (!m || (!/\d/.test(m[1]) && !m[2])) return null;
  let v = m[1] === 'medio' ? 0.5 : /\d/.test(m[1]) ? Number(m[1].replace(/[.,](?=\d{3}\b)/g, '').replace(',', '.').replace(/[.,]$/, '')) : cifra(m[1]);
  if (m[3]) v += 0.5;
  v *= /^(millon|palo)/.test(m[2] || '') ? 1e6 : m[2] ? 1e3 : 1;
  return Number.isFinite(v) && v > 0 ? v : null;
}
const sinAnio = (t) => t.replace(/\b20\d\d\b/g, ' ');
const pideFalta = (t) => /\b(falta\w*|llegar|llego|alcanzar|completar|cumplir)\b/.test(t) && !/\b(deb\w*|client\w*|credit\w*|recarg\w*|dias? (para|falta\w*))\b/.test(t) && !!valorDicho(sinAnio(t)) && /\b(millon(es)?|palos?|mil|mes|meta|vend\w*|ventas|ingres\w*)\b|\$/.test(t);

async function faltaPara(texto) {
  const t = plano(texto);
  let meta = valorDicho(sinAnio(t));
  if (meta < 1000) meta *= 1000; // "llegar a 800" son 800 mil; la respuesta dice el valor
  const { actual: a } = await enCache('plan-financiero', () => planFinanciero()), p = periodoDe(t), enlaces = [{ texto: 'Abrir Gastos y Metas', a: '/admin/gastos-y-metas' }];
  const falta = meta - a.ingresos, otro = p.dicho && !p.enCurso ? ' Lo calculé para este mes.' : '';
  const filas = [fila('Llevas este mes', cop(a.ingresos)), fila('Si renuevan los que faltan', `${cop(a.porRenovar)}, estimado`)];
  if (falta <= 0) return { texto: `Ya llegaste: este mes llevas ${cop(a.ingresos)}, ${cop(-falta)} por encima de ${cop(meta)}.${otro}`, avance: avance(a.ingresos, meta), filas, enlaces };
  const r = mesesHastaHoy(), l = (await datos()).pagos.filter(x => enPeriodo(r, x.fecha)), prom = l.length ? l.reduce((s, x) => s + x.monto, 0) / l.length : 0, queda = falta - a.porRenovar;
  if (prom) filas.push(fila('Pago promedio en 12 meses', cop(prom)));
  return {
    texto: `Para ${cop(meta)} te faltan ${cop(falta)} y ${n(a.diasRestantes, 'queda 1 día', `quedan ${a.diasRestantes} días`).replace(/^\d+ /, '')}, contando hoy. ${queda <= 0 ? 'Llegarías si renuevan todos los que vencen este mes.' : `${a.porRenovar > 0 ? `Aunque renueven todos los que vencen este mes, faltarían ${cop(queda)}` : 'No quedan renovaciones este mes, así que tendría que salir de ventas nuevas'}${prom ? `: unos ${Math.ceil(queda / prom)} pagos de los que sueles recibir` : ''}.`}${otro}`,
    avance: avance(a.ingresos, meta), filas, enlaces, sugerencias: ['¿Cuánto entra si todos renuevan?', '¿Quién me debe?'],
  };
}

// ── ¿Y si cambio el precio? ──
const pidePrecio = (t) => /\bsi (le |les |yo )?(subo|subimos|subiera|subiese|aumento|aumentamos|aumentara|bajo|bajamos|bajara|rebajo|rebajara|cobro|cobrara|cobramos)\b/.test(t) && /\b(precios?|tarifas?|plan(es)?|pesos|mil|por ciento|licencias?|mensualidad|cobro|cobrara)\b|%|\$|\d{3}/.test(t);

async function siCambia(texto) {
  const t = plano(texto), plan = planDe(t.replace(/\b(el|al|del|la) (mensual|semestral|anual)\b/g, 'plan $2')), baja = /\b(baj\w*|rebaj\w*)\b/.test(t), enlaces = [{ texto: 'Abrir Planes', a: '/admin/plans' }];
  const porc = Number(t.match(/(\d+(?:[.,]\d+)?) ?(?:%|por ciento)/)?.[1]?.replace(',', '.')) || null, valor = porc ? null : valorDicho(t);
  if (!porc && !valor) return { texto: 'Dime cuánto cambiaría el precio y hago la cuenta con tus pagos del último año.', sugerencias: ['Si subo el precio 2.000 pesos, ¿cuánto gano?', 'Si subo el plan mensual 10%, ¿cuánto gano?'], enlaces };
  // Es la cuenta de un mes normal: meses completos, sin el que va en curso
  const h = new Date(), ym = (k) => iso(new Date(h.getFullYear(), h.getMonth() - k, 1)).slice(0, 7), r = { desde: ym(12), hasta: ym(1) }, l = (await datos()).pagos.filter(x => enPeriodo(r, x.mes) && (!plan || x.plan === plan)), de = plan ? ` de plan ${plan.toLowerCase()}` : '';
  if (l.length < 5) return { texto: `Solo hay ${n(l.length, 'pago', 'pagos')}${de} en los últimos 12 meses completos: es muy poco para hacer la cuenta.`, enlaces };
  const total = l.reduce((s, x) => s + x.monto, 0), prom = total / l.length;
  // "si cobro 20.000" es el precio nuevo; "si subo 2.000", la diferencia
  const nuevo = !porc && (/\bcobr\w*\b/.test(t) && !/\bmas\b/.test(t) || /\b(precio|plan|mensual|semestral|anual) a \$? ?\d/.test(t) || /\b(subo|bajo|aumento|rebajo) a \$? ?\d/.test(t));
  const dif = porc ? (prom * porc / 100) * (baja ? -1 : 1) : nuevo ? valor - prom : valor * (baja ? -1 : 1), extra = dif * l.length;
  if (prom + dif <= 0) return { texto: `El pago promedio${de} es de ${cop(prom)}: con esa rebaja no quedaría nada.`, enlaces };
  const meses = new Set(l.map(x => x.mes)).size, queda = Math.floor((l.length * dif) / (prom + dif)), faltan = Math.ceil((l.length * -dif) / (prom + dif));
  const cuanto = `${cop(Math.abs(dif))} ${dif >= 0 ? 'más' : 'menos'}`;
  return {
    texto: `Con ${cuanto} en cada pago${de} entrarían ${cop(Math.abs(extra) / meses)} ${dif >= 0 ? 'más' : 'menos'} al mes, si todos siguen pagando. ${dif >= 0 ? queda ? `Dejaría de convenirte si pierdes más del ${pct((dif / (prom + dif)) * 100)} de los pagos: ${queda} de cada ${l.length}.` : `Con perder 1 pago de cada ${l.length} ya no te convendría.` : `Para no perder, tendrías que vender ${n(faltan, 'pago', 'pagos')} más por cada ${l.length} (${pct((faltan / l.length) * 100)}).`}`,
    nota: `Es una cuenta con tus ${l.length} pagos${de} de los últimos ${n(meses, 'mes completo', 'meses completos')}, no un pronóstico: no sé quién se iría. Un pago de varias pantallas cuenta una sola vez.`,
    filas: [fila('Pago promedio hoy', cop(prom)), fila('Pago promedio nuevo', cop(prom + dif)), fila('Diferencia en un año', signo((extra / meses) * 12))], enlaces, sugerencias: ['¿Qué plan me deja más margen?', '¿Cuánto me cuesta una pantalla?'],
  };
}

// ── Ventas mes a mes ── La misma serie de Análisis Financiero
async function ventasMes(texto) {
  const { serie } = await analisisFinanciero({}), p = periodoDe(texto), enlaces = [{ texto: 'Abrir Análisis Financiero', a: '/admin/analisis-financiero' }], gana = /\b(ganancias?|gan(e|o|amos)|utilidad)\b/.test(plano(texto));
  const l = p.dicho && !(p.tipo === 'mes') ? serie.filter(m => enPeriodo(p, m.mes)) : serie.slice(-12);
  if (!l.length) return { texto: `No hay ventas registradas${p.dicho ? ` en ${p.nombre}` : ''}.`, enlaces };
  const de = (m) => (gana ? m.ganancia : m.ingresos), mejor = [...l].sort((a, b) => de(b) - de(a))[0], total = l.reduce((s, m) => s + de(m), 0);
  return {
    texto: `En ${l.length === 1 ? nombreMes(l[0].mes) : `${l.length} meses`} ${gana ? 'la ganancia fue de' : 'entraron'} ${signo(total)}${gana ? ', antes de gastos fijos' : ''}. El mejor mes ${mejor.parcial ? 'es' : 'fue'} ${nombreMes(mejor.mes)}, con ${signo(de(mejor))}${mejor.parcial ? ', y aún no termina' : ''}.${await notaMes(l)}`,
    grafico: columnas(l.map(m => ({ nombre: mesCorto(m.mes), titulo: mayus(nombreMes(m.mes)), valor: de(m), marcado: m === mejor, parcial: m.parcial }))),
    ...recortar([...l].reverse().map(m => fila(mayus(nombreMes(m.mes)), `${signo(de(m))}${m.parcial ? ' · en curso' : ''}`))), enlaces, sugerencias: ['¿Qué cambió frente al mes anterior?', '¿Qué plan se vende más?'],
  };
}

const calculoDe = (t) => (pidePrecio(t) ? 'precio' : pideFalta(t) ? 'falta_para' : pideFechas(t) ? 'comparar_fechas' : null);
const consultasCalculo = {
  comparar_fechas: compararFechas, falta_para: faltaPara, precio: siCambia, ventas_mes: ventasMes,
  grafico: async () => ({ texto: '¿De qué hago el gráfico?', sugerencias: ['Gráfica de ingresos', 'Gráfica de ingresos y costos', 'Gráfica de bajas', 'Gráfica de clientes por plan', 'Gráfica de medios de pago', 'Gráfica de fallas'] }),
};
module.exports = { consultasCalculo, calculoDe, notaMes, parDe, valorDicho };
