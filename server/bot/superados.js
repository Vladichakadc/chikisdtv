// Qué indicadores van mejor que el año pasado. Chiki lo celebra con una fiesta
// (`festejo`), así que se mide con cuidado: los meses que existen en los
// dos años y, en el que va en curso, hasta el mismo día, igual que Análisis Financiero, y las bajas son mejores si bajan.
const { Baja, Venta } = require('../models');
const { analisisFinanciero, claveMes, diaDe } = require('../services/finanzas');
const { enCache } = require('../utils/cacheDashboard');
const { getPeriodoActual } = require('../utils/dateUtils');
const { categoriaMotivo } = require('../utils/motivosBaja');
const { nombreMes } = require('./entidades');
const { MESES, cop } = require('./texto');

const MINIMO = 5; // con menos casos el año pasado, un porcentaje no dice nada
const dos = (n) => String(n).padStart(2, '0');
const pct = (a, b) => `${String(Math.round(Math.abs((a - b) / b) * 1000) / 10).replace('.', ',')}%`;
const signo = (v) => `${v < 0 ? '-' : ''}${cop(Math.abs(v))}`;
const mayus = (t) => t[0].toUpperCase() + t.slice(1);
const juntar = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} y ${l.at(-1)}`);

// `antes` tiene que ser positivo: contra una pérdida o un cero no hay porcentaje
const festejoDe = (clave, titulo, ahora, antes, frente) => (antes > 0 && ahora > antes ? { clave, texto: `${mayus(titulo)}: ${pct(ahora, antes)} más que ${frente}.` } : undefined);

// Los meses de `anio` que también existen el año anterior
function mesesComunes(serie, anio, p = getPeriodoActual()) {
  const hay = new Set(serie.map(m => m.mes)), tope = anio === p.anioActual ? p.mesActual : 12;
  return Array.from({ length: tope }, (_, i) => dos(i + 1)).filter(m => hay.has(`${anio}-${m}`) && hay.has(`${anio - 1}-${m}`));
}
// El mes `m` de la serie; el del año pasado que hoy va en curso, hasta el mismo día
const alMismoDia = (m, p = getPeriodoActual()) => (m && m.mes === `${p.anioActual - 1}-${dos(p.mesActual)}` ? m.alDia || m : m);
const etiqueta = (meses, hastaHoy) => (hastaHoy && meses[0] === '01' ? 'en lo que va del año' : meses.length === 12 ? 'en todo el año' : meses.length === 1 ? `en ${MESES[Number(meses[0]) - 1]}` : `de ${MESES[Number(meses[0]) - 1]} a ${MESES[Number(meses.at(-1)) - 1]}`);

async function leer() {
  const [{ serie }, bajas, ventas] = await Promise.all([
    analisisFinanciero({}), Baja.findAll({ attributes: ['anio', 'mes', 'fechaBaja', 'motivo'], raw: true }), Venta.findAll({ attributes: ['anio', 'mes', 'fecha', 'tipoPago'], raw: true }),
  ]);
  const p = getPeriodoActual();
  // En enero van pocos días: se mide el año que acaba de terminar
  const anio = p.mesesCerrados ? p.anioActual : p.anioActual - 1, meses = mesesComunes(serie, anio, p);
  const en = (a) => new Set(meses.map(m => `${a}-${m}`)), ahora = en(anio), antes = en(anio - 1);
  const suma = (k) => [ahora, antes].map(s => serie.reduce((t, m) => t + (s.has(m.mes) ? Number((anio === p.anioActual ? alMismoDia(m, p) : m)[k]) || 0 : 0), 0));
  const corte = `${p.anioActual - 1}-${dos(p.mesActual)}`, yaPaso = (r) => anio !== p.anioActual || claveMes(r) !== corte || diaDe(r, r.fechaBaja || r.fecha) <= p.dia;
  const cuenta = (l) => { const c = l.filter(yaPaso).map(claveMes); return [ahora, antes].map(s => c.filter(m => s.has(m)).length); };
  const l = [], poner = (clave, nombre, [a, b], x = {}) => { if (b > 0 && (x.dinero || b >= MINIMO)) l.push({ clave, nombre, ahora: a, antes: b, supera: x.menos ? a < b : a > b, ...x }); };
  if (meses.length) {
    poner('ingresos', 'ingresos', suma('ingresos'), { dinero: true });
    poner('ganancia', 'ganancia', suma('ganancia'), { dinero: true });
    poner('pagos', 'pagos de licencias', suma('ventas'));
    poner('equipos', 'equipos vendidos', suma('unidades'));
    poner('activaciones', 'activaciones', cuenta(ventas.filter(v => v.tipoPago === 'Activacion Pantalla')));
    // Si este año no hay ninguna, lo más seguro es que falten registros
    const b = cuenta(bajas.filter(x => categoriaMotivo(x.motivo).clave !== 'cambio_cuenta'));
    if (b[0] > 0) poner('bajas', 'bajas', b, { menos: true });
  }
  // El mes en curso solo cuenta si ya pasó al mismo mes completo del año pasado
  const este = `${p.anioActual}-${dos(p.mesActual)}`, otro = `${p.anioActual - 1}-${dos(p.mesActual)}`;
  const [a, b] = [este, otro].map(k => serie.find(m => m.mes === k)?.ingresos || 0);
  const mes = b > 0 ? { clave: `mes_${este}`, nombre: `ingresos de ${nombreMes(este)}`, ahora: a, antes: b, supera: a > b, dinero: true, frente: nombreMes(otro) } : null;
  return { anio, contra: anio - 1, periodo: meses.length ? etiqueta(meses, anio === p.anioActual) + (anio === p.anioActual && meses[0] !== '01' ? ', hasta hoy,' : '') : null, lista: l, mes };
}
const superados = () => enCache('asistente-superados', leer);

const claveDe = (r, x) => (x === r.mes ? x.clave : `${x.clave}_${r.anio}`);
function resumir(r) {
  const gana = r.lista.filter(x => x.supera), todos = r.mes?.supera ? [...gana, r.mes] : gana;
  if (!todos.length) return null;
  const partes = gana.map(x => `${x.nombre}, ${pct(x.ahora, x.antes)} ${x.menos ? 'menos' : 'más'}`);
  const texto = [
    partes.length && `${mayus(r.periodo)} ${r.anio === getPeriodoActual().anioActual ? 'vamos' : 'quedamos'} mejor que en ${r.contra}: ${partes.slice(0, 2).join('; ')}.`,
    r.mes?.supera && !partes.length && `Los ${r.mes.nombre} ya pasaron a los de ${r.mes.frente}: ${pct(r.mes.ahora, r.mes.antes)} más.`,
  ].filter(Boolean).join(' ');
  return { claves: todos.map(x => claveDe(r, x)), texto };
}
// Para que lo cuente y lo celebre sin que le pregunten
const festejoDelAnio = async () => resumir(await superados());

const fila = (r, x) => {
  const ver = (v) => (x.dinero ? signo(v) : String(v)), igual = x.ahora === x.antes;
  return { titulo: `${mayus(x.nombre)}${x === r.mes ? ', en curso' : ''}`, detalle: `${ver(x.ahora)}, antes ${ver(x.antes)}${igual ? '' : ` · ${pct(x.ahora, x.antes)} ${x.ahora > x.antes ? 'más' : 'menos'}`}` };
};
async function anioPasado() {
  const r = await superados(), todos = [...r.lista, ...(r.mes ? [r.mes] : [])], enlaces = [{ texto: 'Abrir Análisis Financiero', a: '/admin/analisis-financiero' }];
  if (!todos.length) return { texto: 'Todavía no hay meses en los dos años para comparar.', enlaces };
  const gana = r.lista.filter(x => x.supera), pierde = r.lista.filter(x => !x.supera), f = resumir(r);
  const partes = [];
  if (r.lista.length) {
    const cuando = `${r.periodo} de ${r.anio} frente a ${r.contra}`.replace('en todo el año de', 'en todo').replace('en lo que va del año de', 'lo que va de');
    partes.push(gana.length ? `Comparando ${cuando}, superamos ${gana.length} de ${r.lista.length} indicadores: ${juntar(gana.map(x => (x.menos ? `menos ${x.nombre}` : x.nombre)))}.` : `Comparando ${cuando}, por ahora no superamos ninguno de los ${r.lista.length} indicadores.`);
    if (gana.length && pierde.length) partes.push(`No en ${juntar(pierde.map(x => x.nombre))}.`);
  }
  if (r.mes?.supera) partes.push(`Los ${r.mes.nombre} ya pasaron a los de ${r.mes.frente}, y el mes no ha cerrado.`);
  return { texto: partes.join(' ') || `Los ${r.mes.nombre} todavía no pasan a los de ${r.mes.frente}; el mes no ha cerrado.`, filas: [...gana, ...pierde, ...(r.mes ? [r.mes] : [])].map(x => fila(r, x)), festejo: f ? { clave: f.claves[0], texto: f.texto } : undefined, enlaces, sugerencias: ['Compara este año con el año pasado', '¿Por qué se van los clientes?'] };
}

const SUPERA = /\b(super\w*|gan(amos|ando)|pas(amos|ado)) (al?|el) (ano (pasado|anterior))\b|\b(que|cuales|cuantos) indicadores\b.*\b(super\w*|mejor\w*|subi\w*|gan\w*|ano (pasado|anterior))\b|\ben que (vamos|estamos|voy|superamos|mejoramos|hemos mejorado)\b.*\bano (pasado|anterior)\b/;
// "¿cómo vamos contra el año pasado?", sin decir de qué: todos los indicadores. Si
// nombra las ventas, un mes o una semana, lo contesta `comparar`.
const DE_TODO = /\b(como|que tal|cuanto|vamos|voy|estamos)\b|\b(bajas|activaciones|indicadores)\b/;
function pideAnioPasado(t) {
  if (SUPERA.test(t)) return true;
  const previo = getPeriodoActual().anioActual - 1;
  return new RegExp(`\\b(contra|versus|vs|frente a|compar\\w*( con| a)?|(como|que tal) (vamos|voy|estamos|va|van) con|igual que) (el )?(ano (pasado|anterior)|(ano )?${previo})\\b`).test(t)
    && DE_TODO.test(t) && !/\b(ventas?|vend\w*|ingres\w*|factur\w*|gan\w*|entr\w*|costos?|mes|meses|semanas?|trimestre|quincena)\b/.test(t) && !MESES.some(m => t.includes(m));
}

module.exports = { alMismoDia, anioPasado, festejoDe, festejoDelAnio, mesesComunes, pideAnioPasado, resumir, superados };
