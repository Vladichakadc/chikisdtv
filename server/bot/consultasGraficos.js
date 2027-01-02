// Lo que muestran el calendario del mes, la cascada de clientes, el árbol de bajas y
// fallas y los cambios de plan. Cada una usa el mismo servicio que su página.
const { arbolCasos, DIMENSIONES } = require('../services/arbolCasos');
const { calendario: delMes } = require('../services/calendario');
const { renovacion } = require('../services/indicadoresSuscripcion');
const { movimientoClientes } = require('../services/movimientoClientes');
const { sumarMeses } = require('../services/retencion');
const { todayStr } = require('../utils/dateUtils');
const { nombreMes, aniosDe, periodoDe } = require('./entidades');
const { lineaDe, POR, PAGOS_DE } = require('./linea');
const { conBarras, columnas } = require('./graficos');
const { MESES, cop, plano, recortar, ruta } = require('./texto');

const n = (k, uno, varios) => `${k} ${k === 1 ? uno : varios}`;
const pct = (v) => `${String(Math.round(v * 10) / 10).replace('.', ',')}%`;
const fila = (titulo, detalle, a) => ({ titulo, detalle, ...(a && { a }) });
const ir = (texto, a) => [{ texto: `Abrir ${texto}`, a }];
const mayus = (t) => t[0].toUpperCase() + t.slice(1);
const diaLargo = (f) => new Date(`${f}T12:00:00`).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '');

// ── Calendario (Análisis de Pagos → Calendario) ──
// "febrero": al hablar de lo que vence es el que viene; de pagos o fallas, el pasado
function mesPedido(t, futuro) {
  const hoy = todayStr().slice(0, 7), i = MESES.findIndex(m => new RegExp(`\\b${m}\\b`).test(t));
  if (i >= 0) {
    const mm = String(i + 1).padStart(2, '0'), [anio] = aniosDe(t), a = Number(hoy.slice(0, 4));
    if (anio) return `${anio}-${mm}`;
    const este = `${a}-${mm}`;
    return futuro && este < hoy ? `${a + 1}-${mm}` : !futuro && este > hoy ? `${a - 1}-${mm}` : este;
  }
  return sumarMeses(hoy, /\b(mes pasado|mes anterior|ultimo mes)\b/.test(t) ? -1 : /\b(proximo mes|mes (que viene|proximo|entrante|siguiente))\b/.test(t) ? 1 : 0);
}
const MEDIDA = {
  vencen: { de: d => d.vencen.length, dice: v => n(v, 'vencimiento', 'vencimientos'), no: 'No vence ningún plan' }, pagos: { de: d => d.ingresos, dice: cop, no: 'No hay pagos' }, fallas: { de: d => d.fallas.length, dice: v => n(v, 'falla', 'fallas'), no: 'No hay fallas registradas' },
};
async function calendario(texto) {
  const t = plano(texto), k = /\bfall\w*|\bincidencia/.test(t) ? 'fallas' : /\b(pag\w*|ingres\w*|entr\w*|recaud\w*|vend\w*|ventas?)\b/.test(t) && !/\bvenc\w*/.test(t) ? 'pagos' : 'vencen', m = MEDIDA[k], mes = mesPedido(t, k === 'vencen');
  const linea = lineaDe(texto), { dias: todos, hoy } = await delMes(mes);
  // Los pagos, de la línea que se pidió
  const dias = k !== 'pagos' || linea === 'todas' ? todos : todos.map(d => ({ ...d, ingresos: d.pagos.reduce((s, p) => s + (p.linea === linea ? p.monto : 0), 0) }));
  const enlaces = ir('Calendario', '/admin/analisis-pagos?vista=calendario'), total = dias.reduce((s, d) => s + m.de(d), 0), nombre = nombreMes(mes);
  if (!total) return { texto: `${k === 'pagos' ? `No hay ${PAGOS_DE[linea]}` : m.no} en ${nombre}.`, enlaces };
  // Lo que ya pasó no ayuda a planear: del mes en curso se mira lo que falta
  const faltan = dias.filter(d => d.fecha >= hoy), porVenir = k === 'vencen' && mes === hoy.slice(0, 7) && faltan.some(d => m.de(d)), miro = porVenir ? faltan : dias;
  const con = miro.filter(d => m.de(d)).sort((a, b) => m.de(b) - m.de(a) || a.fecha.localeCompare(b.fecha)), max = m.de(con[0]), picos = con.filter(d => m.de(d) === max), suma = con.reduce((s, d) => s + m.de(d), 0);
  const verbo = k === 'vencen' ? (mes >= hoy.slice(0, 7) ? 'vencen' : 'vencieron') : null;
  return {
    texto: `${porVenir ? `De hoy al final de ${nombre}` : mayus(`en ${nombre}`)} ${verbo ? `${verbo} ${n(suma, 'plan', 'planes')}` : k === 'pagos' ? `entraron ${m.dice(suma)} ${POR[linea]}` : `hubo ${m.dice(suma)}`}. ${picos.length === 1 ? `El día con más es el ${diaLargo(picos[0].fecha)}, con ${m.dice(max)}` : `Hay ${picos.length} días empatados con más, con ${m.dice(max)} cada uno`}.`,
    ...recortar(con.map(d => fila(mayus(diaLargo(d.fecha)), m.dice(m.de(d))))), enlaces, sugerencias: k === 'vencen' ? ['¿Quién vence esta semana?', 'Calendario de pagos'] : ['Calendario de vencimientos'],
  };
}

// ── Cascada de clientes (Análisis Retención → Resumen) ──
async function cascada(texto) {
  const t = plano(texto), { meses } = await movimientoClientes(), enlaces = ir('Análisis Retención', '/admin/retencion');
  if (!meses.length) return { texto: 'Aún no hay activaciones registradas para contar clientes.', enlaces };
  const i = MESES.findIndex(m => new RegExp(`\\b${m}\\b`).test(t)), uno = i >= 0 || /\bmes (pasado|anterior)\b/.test(t) ? meses.find(m => m.mes === mesPedido(t, false)) : null;
  if (i >= 0 && !uno) return { texto: `Para ${nombreMes(mesPedido(t, false))} no hay clientes registrados.`, enlaces };
  const anio = /\b(ano|12 meses|doce meses)\b/.test(t), tres = /\b(3 meses|tres meses|trimestre)\b/.test(t), l = uno ? [uno] : meses.slice(anio ? -12 : tres ? -3 : -1), s = (k) => l.reduce((a, m) => a + m[k], 0), fin = l.at(-1);
  const cuando = uno || l.length === 1 ? nombreMes(fin.mes) : `los últimos ${l.length} meses`, d = fin.final - l[0].inicial;
  return {
    texto: `Empezaste ${cuando} con ${n(l[0].inicial, 'cliente', 'clientes')} y ${fin.parcial ? 'hoy vas en' : 'terminaste con'} ${fin.final}: ${d ? `${n(Math.abs(d), 'cliente', 'clientes')} ${d > 0 ? 'más' : 'menos'}` : 'los mismos'}. ${s('llegan') === 1 ? 'Llegó 1' : `Llegaron ${s('llegan')}`}, ${s('vuelven') === 1 ? 'volvió 1' : `volvieron ${s('vuelven')}`} y se ${s('seVan') === 1 ? 'fue 1' : `fueron ${s('seVan')}`}.`,
    filas: [fila('Al empezar', String(l[0].inicial)), fila('Llegaron', s('llegan') ? `+${s('llegan')}` : '0'), fila('Volvieron', s('vuelven') ? `+${s('vuelven')}` : '0'), fila('Se fueron', s('seVan') ? `-${s('seVan')}` : '0'), fila(fin.parcial ? 'Hoy' : 'Al final', String(fin.final))],
    grafico: l.length > 1 ? columnas(l.map(m => ({ nombre: MESES[Number(m.mes.slice(5)) - 1].slice(0, 3), titulo: nombreMes(m.mes), valor: m.final, parcial: m.parcial })), { dinero: false }) : undefined,
    nota: `Volvió quien pasó más de 60 días sin plan y pagó otra vez.${fin.parcial && fin.porRenovar ? ` A ${fin.porRenovar} todavía les toca renovar este mes.` : ''}`, enlaces, sugerencias: ['¿Cuál es la tasa de renovación?', '¿Quiénes podrían irse?'],
  };
}

// ── Árbol de bajas y de fallas ──
const DIM = [['pais', /\bpais(es)?\b/], ['ciudad', /\bciudad(es)?\b/], ['equipo', /\b(equipos?|dispositivos?|aparatos?)\b/], ['plan', /\bplan(es)?\b/], ['motivo', /\bmotivos?\b/], ['lugar', /\bdonde estuvo\b/], ['causa', /\bcausas?\b/], ['cuenta', /\bcuentas?\b/], ['canal', /\b(canal|como llegaron)\b/], ['tiempo', /\b(tiempo|duraron)\b/], ['cliente', /\btipos? de cliente\b/], ['tipo', /\b(tipos? de falla|que paso)\b/]];
const MARCA = [['Fire TV', /\bfire ?(tv|stick)?\b/], ['TV Box', /\btv ?box\b/], ['ONN', /\bonn\b/], ['Xiaomi', /\bxiaomi\b/]];
// «Sin señal» sí es un dato: solo esto es lo que no se anotó
const NO_DICE = /^(Sin (país|ciudad|dato|tipo|anotar|causa anotada|motivo|plan)|Toda la cuenta)/;
// Los datos que nombra la pregunta, en el orden en que los dice
const dimsDe = (t, de) => DIM.filter(([k]) => DIMENSIONES[de].some(([x]) => x === k)).map(([k, re]) => [k, t.search(re)]).filter(([, i]) => i >= 0).sort((a, b) => a[1] - b[1]).map(([k]) => k);
async function arbolDe(texto) {
  const t = plano(texto), de = /\b(fallas?|problemas?|incidencias?|tickets?|soporte)\b/.test(t) ? 'fallas' : 'bajas', uno = de === 'bajas' ? 'baja' : 'falla', enlaces = de === 'bajas' ? ir('Árbol de bajas', '/admin/analisis-bajas?vista=arbol') : ir('Árbol de fallas', '/admin/fallas?vista=arbol');
  const periodo = /\b(historial|historia|siempre|todo el tiempo)\b/.test(t) ? 'todo' : /\b(3|tres) meses\b|\btrimestre\b/.test(t) ? 'tres' : 'doce', cuando = { tres: 'los últimos 3 meses', doce: 'los últimos 12 meses', todo: 'todo el historial' }[periodo];
  const marca = MARCA.find(([, re]) => re.test(t))?.[0], camino = marca ? [{ dim: 'equipo', valor: marca }] : [], pide = dimsDe(t, de).filter(k => !(marca && k === 'equipo')), orden = pide.length ? pide : [de === 'bajas' ? 'motivo' : 'tipo', 'pais', 'equipo'];
  let d = await arbolCasos({ de, periodo, camino });
  const casos = d.niveles.at(-1).casos;
  if (!casos) return { texto: `No hay ${de}${marca ? ` de clientes con ${marca}` : ''} en ${cuando}.`, enlaces };
  // Baja por el grupo que más pesa de cada dato, sin seguir por lo que no está anotado
  let empate = [];
  const pasos = [], primero = d.dimensiones.find(x => x.clave === orden[0]);
  for (const k of orden) {
    const x = d.dimensiones.find(y => y.clave === k), g = x?.grupos.find(y => !NO_DICE.test(y.valor));
    if (k === orden[0] && g) empate = x.grupos.filter(y => y.casos === g.casos && !NO_DICE.test(y.valor)).map(y => y.valor);
    if (!g) break;
    if (empate.length > 1) break;
    pasos.push({ nombre: x.nombre, ...g });
    camino.push({ dim: k, valor: g.valor });
    d = await arbolCasos({ de, periodo, camino });
    if (g.casos < 2) break;
  }
  const fin = pasos.at(-1);
  return {
    texto: `En ${cuando} hubo ${n(casos, uno, de)}${marca ? ` de clientes con ${marca}` : ''}. ${empate.length > 1 ? `Empatan ${empate.slice(0, -1).join(', ')} y ${empate.at(-1)}, con ${primero.grupos.find(g => g.valor === empate[0]).casos} cada uno.` : pasos.length ? `El camino que más pesa: ${pasos.map(p => `${p.valor} (${p.casos})`).join(' → ')}.` : 'A todas les falta ese dato.'}${fin && fin.casos < 5 ? ' Son pocos casos: tómalo como una pista.' : ''}`,
    filas: primero ? conBarras(primero.grupos.map(g => fila(g.valor, `${n(g.casos, uno, de)} · ${pct(g.pct)}`)), primero.grupos.map(g => g.casos)) : [],
    nota: 'En la página puedes abrir cada grupo por otro dato hasta llegar a los clientes. El operador de internet no se guarda.', enlaces, sugerencias: de === 'bajas' ? ['¿Quiénes se van más?', 'Árbol de fallas'] : ['¿Qué equipo falla más?', 'Árbol de bajas'],
  };
}

// ── Cambios de plan (Análisis Retención → Indicadores) ──
async function cambiosPlan(texto) {
  const t = plano(texto), { cambios: c } = await renovacion(), enlaces = ir('Indicadores', '/admin/retencion?vista=indicadores'), planes = [...new Set([...t.matchAll(/\b(mensual|trimestral|semestral|anual)(es)?\b/g)].map(m => mayus(m[1])))];
  if (!c.total) return { texto: 'Aún no hay planes vencidos para saber a cuál se pasan.', enlaces };
  const [de, a] = planes, lo = c.pasos.filter(p => (a ? p.de === de && p.a === a : de ? p.de === de || p.a === de : true));
  const nota = 'Cuenta lo que pasó con cada plan que venció en los últimos 12 meses.';
  if (a) { const p = lo[0]; return { texto: p ? `${n(p.clientes, 'cliente pasó', 'clientes pasaron')} de ${de} a ${a} en los últimos 12 meses.` : `Nadie pasó de ${de} a ${a} en los últimos 12 meses.`, nota, enlaces, sugerencias: ['¿A qué plan se pasan?'] }; }
  const sobre = de ? c.planes.find(p => p.nombre === de) : c;
  if (!sobre) return { texto: `No venció ningún plan ${de} en los últimos 12 meses.`, nota, enlaces };
  return {
    texto: `De ${n(sobre.total, `plan${de ? ` ${de}` : ''} que venció`, `planes${de ? ` del ${de}` : ''} que vencieron`)}, ${sobre.sube} ${sobre.sube === 1 ? 'pasó' : 'pasaron'} a uno más largo, ${sobre.baja} a uno más corto, ${sobre.igual} ${sobre.igual === 1 ? 'siguió' : 'siguieron'} igual y ${sobre.perdido} no ${sobre.perdido === 1 ? 'renovó' : 'renovaron'}.`,
    ...recortar(lo.map(p => fila(`De ${p.de} a ${p.a}`, n(p.clientes, 'cliente', 'clientes')))), nota, enlaces, sugerencias: ['¿Qué plan se vende más?', '¿Cuál es la tasa de renovación?'],
  };
}

// Qué consulta de este archivo pide el mensaje; null si ninguna
function graficoDe(t) {
  const dice = (re) => re.test(t);
  if (dice(/^(y )?que (es|son|significa|quiere decir)\b/)) return null;
  if (dice(/\bcalendario\b/) && !dice(/\b(cuentas? padres?|recargas?)\b/)) return 'calendario';
  if (dice(/\b(que|cual(es)?) dias?\b.*\b(vencen?|vencimientos?|se vencen?)\b.*\bmas\b|\b(que|cual(es)?) dias?\b.*\bmas\b.*\b(vencen?|vencimientos?|fallas?)\b|\bdias? con mas (vencimientos|fallas|renovaciones)\b/)) return 'calendario';
  if (dice(/\bcascada\b/) && !dice(/\b(ganancias?|ingresos?|costos?)\b/)) return 'cascada';
  if (dice(/\bcon cuantos clientes\b.*\b(empec\w*|empez\w*|arranc\w*|inici\w*|termin\w*|cerr\w*|quede|quedamos|acab\w*)\b|\bmovimiento (neto )?(de|del numero de) clientes\b|\bcambio (de|en) (el )?numero de clientes\b/)) return 'cascada';
  // Sin período, "¿cuántos clientes perdimos?" pregunta por las bajas
  if (dice(/\bclientes (gane|ganamos|perdi|perdimos)\b|\b(gane|ganamos|perdi|perdimos) (mas )?clientes\b/) && periodoDe(t).dicho) return 'cascada';
  if (dice(/\barbol\b/) && dice(/\b(bajas?|cancelaciones|fallas?|tickets?|soporte|problemas?|incidencias?)\b/)) return 'arbol_casos';
  if (dice(/\bde donde salen (las )?(bajas|cancelaciones|fallas|incidencias)\b|\b(bajas|cancelaciones|fallas|incidencias) por \w+( de \w+)?(,| y| y por|,? por) (pais|equipo|plan|motivo|ciudad|dispositivo|causa|cuenta)\b/)) return 'arbol_casos';
  if (dice(/\b(pasaron|paso|pasan|pasado|cambiaron|cambio|cambian|subieron|bajaron|bajo|subio|migraron|migran|migracion)\b.*\b(de|del|entre|a|al)\b.*\b(plan(es)?|mensual|semestral|anual|trimestral)\b/) && dice(/\b(quien(es)?|cuant[oa]s|que clientes|a que plan|entre planes|de plan|migracion|clientes)\b/) && !dice(/\b(precio|valor|ingresos?|ventas?|por que|como (cambio|le cambio))\b/)) return 'cambios_plan';
  if (dice(/\b(a que plan se (pasan|cambian|mueven))\b|\b(upgrades?|downgrades?)\b(?=.*\bplan)|^(y )?(los )?cambios de plan$/)) return 'cambios_plan';
  return null;
}

const consultasGraficos = { calendario, cascada, arbol_casos: arbolDe, cambios_plan: cambiosPlan };
module.exports = { consultasGraficos, graficoDe };
