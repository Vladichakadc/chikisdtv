// Análisis de retención: "de los clientes que activamos, ¿cuántos siguen con
// nosotros N meses después?".
//
// Reglas (una sola definición, la misma en toda la página):
//   · Cohorte      → mes de la PRIMERA "Activacion Pantalla" del cliente.
//   · Plan inicial → tipoPlan de esa primera activación.
//   · Cobertura    → cada venta (salvo cortesías) cubre los meses de su plan:
//                    Mensual 1, Semestral 6+1 = 7, Anual 12+2 = 14; los planes
//                    con forma "N + M" (p. ej. "3+1 Mundial") cubren N+M meses.
//   · Sigue con nosotros en el mes N → su cobertura llega hasta ese mes o más
//                    allá. Es una curva de supervivencia: solo baja, nunca sube
//                    (un cliente que pagó tarde no "revive" la curva).
//   · Hoy          → quién sigue, quién llegó y quién se fue llega hasta hoy, con el
//                    mes en curso. En ese mes solo se cuenta como ido a quien ya se
//                    le pasó el día de renovar; los demás van en `porRenovar`.
//   · Corte        → último mes completo: hasta ahí se miden las curvas («¿cuántos
//                    siguen N meses después?»), que necesitan el mes entero.
//   · Promedios    → curva de supervivencia (Kaplan-Meier) sobre todos los
//                    clientes: cada mes pesa por los clientes que lo vivieron
//                    (una cohorte de 2 clientes no pesa lo mismo que una de 40).
const { Op } = require('sequelize');
const { Venta, TablaCliente } = require('../models');
const { todayStr } = require('../utils/dateUtils');
const { enCache } = require('../utils/cacheDashboard');
const { nombrador } = require('../utils/lugares');
const { leerFiltros: leerFiltrosURL } = require('../utils/leerFiltros');

const MAX_MESES = 18;
const HITOS = [1, 3, 6, 12];
// Por plan también se mide a 18 meses: el anual (12 + 2) solo se pone a prueba en el mes 14
const HITOS_PLAN = [6, 12, 18];
const MESES_PLAN = { 'Plan Mensual': 1, 'Plan Semestral': 7, 'Plan Anual': 14 };
const PLANES_PRINCIPALES = ['Plan Mensual', 'Plan Semestral', 'Plan Anual'];

function mesesDePlan(tipoPlan) {
  const t = String(tipoPlan || '').trim();
  if (MESES_PLAN[t]) return MESES_PLAN[t];
  const m = t.match(/(\d+)\s*(?:meses?)?\s*\+\s*(\d+)/i);
  if (m) return Number(m[1]) + Number(m[2]);
  // Nombres del catálogo: "Plan Semestral 1 Pantalla"
  if (/semestral/i.test(t)) return MESES_PLAN['Plan Semestral'];
  if (/anual/i.test(t)) return MESES_PLAN['Plan Anual'];
  return 1;
}

const ym = (fecha) => String(fecha).slice(0, 7);
function sumarMeses(mes, n) {
  const [y, m] = mes.split('-').map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
function mesesEntre(a, b) {
  const [ya, ma] = a.split('-').map(Number);
  const [yb, mb] = b.split('-').map(Number);
  return (yb - ya) * 12 + (mb - ma);
}
function ultimoMesCerrado(hoy = new Date()) {
  const d = new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
// '2026-11-30' + 3 meses → '2027-02-28': el último día del mes si no existe
function sumarMesesDia(fecha, n) {
  const mes = sumarMeses(ym(fecha), n), [y, m] = mes.split('-').map(Number);
  return `${mes}-${String(Math.min(Number(String(fecha).slice(8, 10)) || 1, new Date(y, m, 0).getDate())).padStart(2, '0')}`;
}
const pct = (a, b) => (b > 0 ? Math.round((a / b) * 1000) / 10 : null);

// Filtros de la página: dentro de cada uno vale cualquiera de las opciones.
// Todos son datos con los que el cliente ENTRÓ. No se filtra por "sigue / se
// fue": elegir solo a los que siguen daría siempre 100 % de retención.
const OTROS_PLANES = 'Otros planes';
const planDe = (c) => (PLANES_PRINCIPALES.includes(c.plan) ? c.plan : OTROS_PLANES);
const FILTROS = {
  planes: planDe,
  anios: (c) => c.cohorte.slice(0, 4),
  tipos: (c) => c.tipo,
  paises: (c) => c.pais,
};
const leerFiltros = (texto) => leerFiltrosURL(texto, Object.keys(FILTROS));

function opcionesFiltros(clientes) {
  const unicos = (k) => [...new Set(clientes.map(FILTROS[k]))];
  const alfabetico = (k) => unicos(k).sort((a, b) => a.startsWith('Sin ') - b.startsWith('Sin ') || a.localeCompare(b, 'es'));
  const planes = unicos('planes');
  return {
    planes: [...PLANES_PRINCIPALES, OTROS_PLANES].filter(p => planes.includes(p)),
    anios: unicos('anios').sort().reverse(),
    tipos: alfabetico('tipos'),
    paises: alfabetico('paises'),
  };
}

// Cuántos entraron y cuántos siguen, por grupo (de mayor a menor)
function agrupar(clientes, de, vigente) {
  const grupos = new Map();
  for (const c of clientes) {
    const g = grupos.get(de(c)) || { nombre: de(c), clientes: 0, siguen: 0 };
    g.clientes += 1;
    if (vigente(c)) g.siguen += 1;
    grupos.set(g.nombre, g);
  }
  return [...grupos.values()].map(g => ({ ...g, pct: pct(g.siguen, g.clientes) })).sort((a, b) => b.clientes - a.clientes);
}

// Cálculo puro (recibe las ventas y las fichas de clientes): fácil de probar
// `hoy` (AAAA-MM-DD) agrega el mes en curso; sin él todo llega hasta `corte`
function calcularRetencion(ventas, { hoy = null, corte = hoy ? sumarMeses(ym(hoy), -1) : ultimoMesCerrado(), fichas = [], filtros = {} } = {}) {
  const tope = hoy ? ym(hoy) : corte;
  // Cubre el mes en curso, o pagó el pasado y aún no le toca renovar
  const vigente = (c) => c.hasta >= tope || (!!hoy && c.hasta === corte && c.vence >= hoy);
  const nombrePais = nombrador(fichas.map(f => f.pais)); // «colombia» y «Colombia» son uno
  const ficha = new Map(fichas.map(f => [String(f.customerId).trim(), f]));
  const texto = (v, vacio) => String(v || '').trim() || vacio;
  const clientes = new Map(); // customerId → { cohorte, plan, hasta }
  // 1. Cohorte y plan inicial
  const ordenadas = ventas.filter(v => v.fecha && v.customerId && (!hoy || String(v.fecha).slice(0, 10) <= hoy)).sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)));
  for (const v of ordenadas) {
    if (v.tipoPago !== 'Activacion Pantalla') continue;
    const id = String(v.customerId).trim();
    if (clientes.has(id)) continue;
    const f = ficha.get(id);
    clientes.set(id, {
      id, cohorte: ym(v.fecha), activo: String(v.fecha).slice(0, 10), vence: null, plan: v.tipoPlan || 'Sin clasificar', hasta: null,
      nombre: [f?.nombre || v.nombre, f?.apellido || v.apellido].map(t => texto(t, '')).filter(Boolean).join(' ') || id,
      tipo: texto(f?.tipoCliente, 'Sin tipo'), pais: nombrePais(f?.pais) || 'Sin país',
    });
  }
  // 2. Hasta dónde llega la cobertura de cada cliente
  for (const v of ordenadas) {
    if (v.tipoPago === 'Cortesia') continue;
    const c = clientes.get(String(v.customerId).trim());
    if (!c) continue;
    const fin = sumarMeses(ym(v.fecha), mesesDePlan(v.tipoPlan) - 1);
    if (!c.hasta || fin > c.hasta) c.hasta = fin;
    const vence = sumarMesesDia(v.fecha, mesesDePlan(v.tipoPlan));
    if (!c.vence || vence > c.vence) c.vence = vence;
  }

  const todos = [...clientes.values()].filter(c => c.cohorte <= tope);
  const medibles = todos.filter(c => Object.entries(FILTROS).every(([k, de]) => !filtros[k]?.length || filtros[k].includes(de(c))));
  const sigueEn = (c, n) => {
    const objetivo = sumarMeses(c.cohorte, n);
    if (objetivo > corte) return n === 0 ? true : null; // aún no transcurre; el de entrada ya cuenta
    return c.hasta >= objetivo;
  };

  // Salidas mes a mes: de los que seguían al inicio del mes N (y cuyo mes N ya
  // transcurrió), cuántos no llegaron. Es la "tasa de abandono" de ese mes.
  function salidasDe(grupo) {
    const out = [];
    for (let n = 1; n <= MAX_MESES; n++) {
      let base = 0, seVan = 0;
      for (const c of grupo) {
        const antes = sigueEn(c, n - 1), ahora = sigueEn(c, n);
        if (antes !== true || ahora === null) continue;
        base += 1; if (!ahora) seVan += 1;
      }
      out.push({ mes: n, base, seVan, pct: pct(seVan, base) });
    }
    return out;
  }

  // Curva de supervivencia (Kaplan-Meier): S(N) = S(N-1) × (1 − abandono del mes N).
  // Combina cohortes de distinta antigüedad sin que la curva "suba" por mezcla.
  // minBase: en grupos chicos, los meses vividos por pocos clientes no se dibujan
  function curva(grupo, minBase = 1) {
    const sal = salidasDe(grupo);
    const puntos = [{ mes: 0, base: grupo.length, siguen: grupo.length, pct: grupo.length ? 100 : null }];
    let s = 1;
    for (const x of sal) {
      if (x.base > 0) s *= 1 - x.seVan / x.base;
      puntos.push({ mes: x.mes, base: x.base, siguen: x.base - x.seVan, pct: x.base >= minBase ? Math.round(s * 1000) / 10 : null });
    }
    return puntos;
  }

  const medidosEn = (grupo, n) => grupo.filter(c => sigueEn(c, n) !== null).length;
  const general = curva(medibles);
  const salidas = salidasDe(medibles);

  // Por plan inicial
  const porPlan = PLANES_PRINCIPALES.map(plan => {
    const grupo = medibles.filter(c => c.plan === plan);
    const cv = curva(grupo, 5);
    return {
      plan, clientes: grupo.length,
      // Con menos de 5 clientes medidos el porcentaje no es confiable
      hitos: Object.fromEntries(HITOS_PLAN.map(h => [h, medidosEn(grupo, h) >= 5 ? cv[h].pct : null])),
      medidos: Object.fromEntries(HITOS_PLAN.map(h => [h, medidosEn(grupo, h)])),
      curva: cv.map(p => p.pct),
    };
  }).filter(p => p.clientes > 0);

  // Curva por año de activación: ¿los clientes nuevos se quedan más o menos
  // que los de años anteriores?
  const anios = [...new Set(medibles.map(c => c.cohorte.slice(0, 4)))].sort();
  const porAnio = anios.map(anio => {
    const grupo = medibles.filter(c => c.cohorte.startsWith(anio));
    return { anio, clientes: grupo.length, curva: curva(grupo, 5).map(p => p.pct) };
  }).filter(a => a.clientes >= 5);

  // Movimiento mes a mes (calendario): llegan (primera activación), se van
  // (el mes siguiente al último mes cubierto) y clientes con servicio al cierre
  const primerMes = medibles.map(c => c.cohorte).sort()[0];
  const movimientos = [];
  if (primerMes) {
    for (let mes = primerMes; mes <= tope; mes = sumarMeses(mes, 1)) {
      const enCurso = !!hoy && mes === tope;
      let llegan = 0, seVan = 0, conServicio = 0, porRenovar = 0;
      for (const c of medibles) {
        if (c.cohorte === mes) llegan += 1;
        if (c.hasta < tope && sumarMeses(c.hasta, 1) === mes) { if (vigente(c)) porRenovar += 1; else seVan += 1; }
        if (c.cohorte <= mes && (enCurso ? vigente(c) : c.hasta >= mes)) conServicio += 1;
      }
      movimientos.push({ mes, llegan, seVan, neto: llegan - seVan, conServicio, ...(enCurso && { parcial: true, porRenovar }) });
    }
  }

  // Antigüedad de quienes siguen hoy
  const TRAMOS = [
    { tramo: 'Menos de 3 meses', hasta: 2 },
    { tramo: '3 a 6 meses', hasta: 6 },
    { tramo: '7 a 12 meses', hasta: 12 },
    { tramo: '1 a 2 años', hasta: 24 },
    { tramo: 'Más de 2 años', hasta: Infinity },
  ];
  const antiguedad = TRAMOS.map(t => ({ tramo: t.tramo, clientes: 0 }));
  for (const c of medibles) {
    if (!vigente(c)) continue;
    const meses = mesesEntre(c.cohorte, tope);
    const i = TRAMOS.findIndex(t => meses <= t.hasta);
    antiguedad[i].clientes += 1;
  }

  // Cohortes (para la tabla de detalle)
  const porCohorte = new Map();
  for (const c of medibles) {
    if (!porCohorte.has(c.cohorte)) porCohorte.set(c.cohorte, []);
    porCohorte.get(c.cohorte).push(c);
  }
  const cohortes = [...porCohorte.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([mes, grupo]) => ({
    mes,
    clientes: grupo.length,
    siguenHoy: grupo.filter(vigente).length,
    // Dentro de una cohorte todos tienen la misma antigüedad: basta la proporción
    retencion: Array.from({ length: MAX_MESES + 1 }, (_, n) => {
      const marcas = grupo.map(c => sigueEn(c, n));
      if (marcas[0] === null) return null;
      return pct(marcas.filter(Boolean).length, grupo.length);
    }),
  }));

  // Vida mediana: primer mes en que sigue menos de la mitad
  const mediana = general.find(p => p.base >= 10 && p.pct != null && p.pct < 50);
  const momentoCritico = salidas.filter(s => s.base >= 10).sort((a, b) => b.pct - a.pct)[0] || null;

  // Movimiento de los últimos 12 meses, hasta hoy, frente a los 12 anteriores hasta
  // el mismo día
  const sumaDe = (desde, hasta, campo) => movimientos.filter(m => m.mes >= desde && m.mes <= hasta).reduce((s, m) => s + m[campo], 0);
  const haceUnAnio = hoy && sumarMeses(tope, -12), dia = hoy && (Number(hoy.slice(8)) === new Date(Number(hoy.slice(0, 4)), Number(hoy.slice(5, 7)), 0).getDate() ? '31' : hoy.slice(8));
  const alMismoDia = hoy && {
    llegan: medibles.filter(c => c.cohorte === haceUnAnio && c.activo.slice(8) <= dia).length,
    // Quien vence hoy aún sigue: hace un año tampoco se cuenta al que vencía este mismo día
    seVan: medibles.filter(c => !vigente(c) && sumarMeses(c.hasta, 1) === haceUnAnio && c.vence.slice(8) < hoy.slice(8)).length,
  };
  const ultimos12 = Object.fromEntries(['llegan', 'seVan'].map(k => [k, {
    valor: sumaDe(sumarMeses(tope, -11), tope, k),
    antes: sumaDe(sumarMeses(tope, -23), sumarMeses(tope, hoy ? -13 : -12), k) + (hoy ? alMismoDia[k] : 0),
  }]));

  // Quiénes son: meses con servicio desde que activaron hasta que se fueron (o hasta el corte)
  const detalle = medibles.map(c => {
    const sigue = vigente(c);
    return { id: c.id, nombre: c.nombre, activo: c.cohorte, plan: c.plan, tipo: c.tipo, pais: c.pais, hasta: c.hasta, vence: c.vence, sigue, meses: mesesEntre(c.cohorte, sigue ? tope : c.hasta) + 1 };
  });

  return {
    corte,
    hasta: tope,
    opciones: opcionesFiltros(todos),
    sinFiltrar: todos.length,
    porPlanEntrada: agrupar(medibles, planDe, vigente),
    porTipo: agrupar(medibles, c => c.tipo, vigente),
    porPais: agrupar(medibles, c => c.pais, vigente),
    ultimos12,
    clientes: detalle,
    reglas: { mesesPlan: MESES_PLAN, maxMeses: MAX_MESES },
    totalClientes: medibles.length,
    siguenHoy: medibles.filter(vigente).length,
    // medidos = clientes que ya cumplieron ese mes de antigüedad
    hitos: HITOS.map(h => ({ mes: h, pct: general[h].pct, medidos: medidosEn(medibles, h) })),
    curva: general,
    salidas,
    porPlan,
    porAnio,
    movimientos,
    antiguedad,
    cohortes,
    vidaMedianaMeses: mediana ? mediana.mes : null,
    momentoCritico,
    mesesCohorte: mesesEntre(medibles.map(c => c.cohorte).sort()[0] || tope, tope) + 1,
  };
}

async function analisisRetencion(opciones) {
  // Se guardan las tablas; cada combinación de filtros se calcula al vuelo
  const { ventas, fichas } = await enCache('retencion', async () => {
    const [ventas, fichas] = await Promise.all([
      Venta.findAll({
        attributes: ['customerId', 'nombre', 'apellido', 'fecha', 'tipoPago', 'tipoPlan'],
        where: { fecha: { [Op.not]: null } },
        raw: true,
      }),
      TablaCliente.findAll({ attributes: ['customerId', 'nombre', 'apellido', 'tipoCliente', 'pais'], raw: true }),
    ]);
    return { ventas, fichas };
  });
  return calcularRetencion(ventas, { hoy: todayStr(), fichas, ...opciones });
}

module.exports = { analisisRetencion, leerFiltros, calcularRetencion, mesesDePlan, ultimoMesCerrado, sumarMeses, sumarMesesDia, mesesEntre, HITOS };
