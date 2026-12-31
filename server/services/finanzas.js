// Análisis Financiero: ¿cuánto entra, cuánto cuesta y cuánto queda?
//
// Reglas:
//   · Ingresos  → todo lo registrado en Pagos (utils/ingresos.js) + ventas de
//                 equipos.
//   · Costos    → licencias: recargas de créditos + 4x1000 (Costo Pantalla);
//                 equipos: lo que costó cada equipo vendido.
//   · Ganancia  → ingresos − costos (EBITDA). Los gastos fijos (internet,
//                 sueldos…) se descuentan aparte, en services/planFinanciero.js.
//   · Filtros   → línea de negocio, año y mes. No hay filtro por plan: las
//                 recargas no se registran por plan y el margen sería falso.
//   · El mes en curso suma en los totales, pero no entra en promedios, mejor
//     mes ni comparaciones: está incompleto.
const { Venta, VentaEquipo, CostoPantalla } = require('../models');
const { getPeriodoActual, esMesParcial, esAnioParcial } = require('../utils/dateUtils');
const { leerFiltros: leer } = require('../utils/leerFiltros');
const { enCache } = require('../utils/cacheDashboard');
const { esPago } = require('../utils/ingresos');
const { mesesDePlan } = require('./retencion');

const LINEAS = { licencias: 'Licencias TV', equipos: 'Equipos' };
const MESES = ['ENERO', 'FEBRERO', 'MARZO', 'ABRIL', 'MAYO', 'JUNIO', 'JULIO', 'AGOSTO', 'SEPTIEMBRE', 'OCTUBRE', 'NOVIEMBRE', 'DICIEMBRE'];
const leerFiltros = (texto) => leer(texto, ['lineas', 'anios', 'meses']);

const num = (v) => Number(v) || 0;
const pct = (a, b) => (b > 0 ? Math.round((a / b) * 1000) / 10 : null);
function claveMes(r) {
  const m = MESES.indexOf(String(r.mes || '').trim().toUpperCase()) + 1;
  return m && r.anio ? `${r.anio}-${String(m).padStart(2, '0')}` : null;
}
// Día del mes de un registro; sin fecha del mismo mes cuenta como del día 1
const diaDe = (r, fecha = r.fecha) => (String(fecha || '').slice(0, 7) === claveMes(r) ? Number(String(fecha).slice(8, 10)) || 1 : 1);
const nombrePlan = (p) => String(p || '').replace(/^Plan\s+/i, '').trim() || 'Sin plan';

const VACIO = { ingLicencias: 0, ingEquipos: 0, recargas: 0, impuesto: 0, costoEquipos: 0 };
const conTotales = (m) => {
  const ingresos = m.ingLicencias + m.ingEquipos;
  const costos = m.recargas + m.impuesto + m.costoEquipos;
  return { ...m, ingresos, costos, ganancia: ingresos - costos, margen: pct(ingresos - costos, ingresos) };
};
function sumar(filas) {
  const t = { ...VACIO };
  for (const f of filas) for (const k of Object.keys(VACIO)) t[k] += f[k];
  return conTotales(t);
}

// Tasa interna de retorno de los flujos mensuales (bisección sobre el valor
// presente). Solo existe si algún mes dio pérdida y otro ganancia.
function tir(flujos) {
  if (!flujos.some(f => f < 0) || !flujos.some(f => f > 0)) return null;
  const vpn = (r) => flujos.reduce((s, f, t) => s + f / Math.pow(1 + r, t), 0);
  let lo = -0.99, hi = 10;
  if (vpn(lo) * vpn(hi) >= 0) return null;
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    if (vpn(lo) * vpn(mid) <= 0) hi = mid; else lo = mid;
  }
  const r = (lo + hi) / 2;
  return { mensual: Math.round(r * 10000) / 100, anual: Math.round((Math.pow(1 + r, 12) - 1) * 1000) / 10 };
}

// Ingreso de licencias repartido en los meses de servicio que cubre cada pago,
// con los de regalo: mensual 1, semestral 7 (6 + 1), anual 14 (12 + 2) y las
// promociones según su nombre (3+1 = 4). Es solo una vista: el ingreso del
// negocio sigue contándose completo en el mes en que se cobra.
const sumarMeses = (ym, n) => { const t = Number(ym.slice(0, 4)) * 12 + Number(ym.slice(5)) - 1 + n; return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`; };
const familiaPlan = (p) => (/semestral/i.test(p) ? 'semestral' : /mensual/i.test(p) ? 'mensual' : /anual/i.test(p) ? 'anual' : 'otros');
function repartirPorMeses(lic, enPeriodo, periodo) {
  const hoy = `${periodo.anioActual}-${String(periodo.mesActual).padStart(2, '0')}`;
  const porMes = new Map();
  const mes = (ym) => {
    if (!porMes.has(ym)) porMes.set(ym, { cobrado: 0, mensual: 0, semestral: 0, anual: 0, otros: 0, repartido: 0 });
    return porMes.get(ym);
  };
  for (const v of lic) {
    const monto = num(v.precioVenta), n = mesesDePlan(v.tipoPlan), fam = familiaPlan(v.tipoPlan);
    mes(v.ym).cobrado += monto;
    for (let i = 0; i < n; i++) { const m = mes(sumarMeses(v.ym, i)); m[fam] += monto / n; m.repartido += monto / n; }
  }
  const claves = [...porMes.keys()].sort();
  const serie = [];
  for (let ym = claves[0]; ym && ym <= claves.at(-1); ym = sumarMeses(ym, 1)) {
    serie.push({ mes: ym, ...Object.fromEntries(Object.entries(mes(ym)).map(([k, x]) => [k, Math.round(x)])), parcial: ym === hoy, futuro: ym > hoy });
  }
  return {
    serie: serie.filter(m => enPeriodo(m.mes)),
    actual: serie.find(m => m.mes === hoy) || null,
    porServir: serie.filter(m => m.futuro).reduce((s, m) => s + m.repartido, 0),
    hasta: serie.length && serie.at(-1).futuro ? serie.at(-1).mes : null,
  };
}

function calcularFinanzas({ ventas, equipos, costos }, filtros = {}, periodo = getPeriodoActual()) {
  const elegido = (k, v) => !filtros[k]?.length || filtros[k].includes(v);
  const conMes = (filas) => filas.map(f => ({ ...f, ym: claveMes(f) })).filter(f => f.ym);
  // Solo la línea elegida; el período se aplica después (hace falta el año anterior para comparar)
  const lic = elegido('lineas', LINEAS.licencias) ? conMes(ventas).filter(esPago) : [];
  const equ = elegido('lineas', LINEAS.equipos) ? conMes(equipos) : [];
  const rec = elegido('lineas', LINEAS.licencias) ? conMes(costos) : [];

  const porMes = new Map();
  const mes = (ym) => {
    if (!porMes.has(ym)) porMes.set(ym, { ...VACIO, ventas: 0, unidades: 0, trmSuma: 0, trmN: 0, alDia: { ...VACIO, ventas: 0, unidades: 0 } });
    return porMes.get(ym);
  };
  // `alDia`: lo mismo, pero hasta el día de hoy de ese mes. Con eso el mes en curso se
  // compara contra otros sin enfrentar un mes a medias con uno completo.
  const dia = periodo.dia || 31;
  const anotar = (r, sumas) => { const m = mes(r.ym); for (const x of diaDe(r) <= dia ? [m, m.alDia] : [m]) for (const [k, v] of Object.entries(sumas)) x[k] += v; };
  for (const v of lic) anotar(v, { ingLicencias: num(v.precioVenta), ventas: 1 });
  for (const e of equ) anotar(e, { ingEquipos: num(e.precioVenta), costoEquipos: num(e.costo), unidades: num(e.itemQuantity) || 1 });
  for (const c of rec) {
    const m = mes(c.ym);
    anotar(c, { recargas: num(c.costoCOP), impuesto: num(c.impuesto4x100COP) });
    if (num(c.trm) > 0) { m.trmSuma += num(c.trm); m.trmN += 1; }
  }
  // Sin huecos: un mes sin ventas de la línea es un mes en $0, hasta el que
  // va en curso (o el último con registros, si alguno quedó con fecha futura).
  const inicio = [...porMes.keys()].sort()[0];
  const fin = [...ventas, ...equipos, ...costos].map(claveMes).filter(Boolean).concat(inicio ? `${periodo.anioActual}-${String(periodo.mesActual).padStart(2, '0')}` : []).sort().at(-1);
  for (let ym = inicio; ym && ym <= fin; ym = sumarMeses(ym, 1)) mes(ym);
  const todos = [...porMes.keys()].sort().map(ym => {
    const { trmSuma, trmN, alDia, ...m } = porMes.get(ym);
    const [anio, mm] = ym.split('-');
    return { mes: ym, anio, numMes: String(Number(mm)), ...m, trm: trmN ? Math.round(trmSuma / trmN) : null, parcial: esMesParcial(anio, mm, periodo), alDia: conTotales(alDia) };
  });

  const enPeriodo = (ym) => elegido('anios', ym.slice(0, 4)) && elegido('meses', String(Number(ym.slice(5))));
  let acumulado = 0;
  const serie = todos.filter(m => enPeriodo(m.mes)).map(m => {
    const t = conTotales(m);
    acumulado += t.ganancia;
    return { ...t, acumulado };
  });
  const cerrados = serie.filter(m => !m.parcial);
  const totales = sumar(serie);

  // Con un solo año elegido: los mismos meses del año anterior. El mes en curso
  // también cuenta, contra ese mes del año pasado hasta el mismo día
  let comparacion = null;
  if (filtros.anios?.length === 1 && serie.length) {
    const anio = Number(filtros.anios[0]);
    // Un mes sin movimientos este año también cuenta: quitarlo del año anterior escondería la caída
    const limite = anio === periodo.anioActual ? periodo.mesActual : 12;
    const meses = Array.from({ length: limite }, (_, i) => String(i + 1))
      // Antes del primer registro de la línea no hay dato que comparar
      .filter(m => elegido('meses', m) && `${anio - 1}-${m.padStart(2, '0')}` >= inicio);
    const enCurso = (m) => anio === periodo.anioActual && Number(m.numMes) === periodo.mesActual;
    const antes = todos.filter(m => m.anio === String(anio - 1) && meses.includes(m.numMes)).map(m => (enCurso(m) ? m.alDia : m));
    if (antes.length) comparacion = { anio: String(anio - 1), meses: meses.length, hastaHoy: anio === periodo.anioActual && meses.includes(String(periodo.mesActual)), actual: sumar(serie.filter(m => meses.includes(m.numMes))), antes: sumar(antes) };
  }

  // Un año en curso ya no es parcial si solo se eligieron meses cerrados
  const sinCerrar = !filtros.meses?.length || filtros.meses.some(m => Number(m) > periodo.mesesCerrados);
  const anual = [...new Set(serie.map(m => m.anio))].map(anio => {
    const suyos = serie.filter(m => m.anio === anio);
    return { anio, ...sumar(suyos), parcial: esAnioParcial(anio, periodo) && sinCerrar };
  });

  const agrupar = (filas, clave) => {
    const g = new Map();
    for (const f of filas) {
      const k = clave(f);
      const a = g.get(k) || { nombre: k, ingresos: 0, costo: 0, unidades: 0, sinCosto: 0 };
      a.ingresos += num(f.precioVenta); a.costo += num(f.costo);
      a.unidades += num(f.itemQuantity) || 1;
      if (!(num(f.costo) > 0)) a.sinCosto += 1;
      g.set(k, a);
    }
    return [...g.values()].sort((a, b) => b.ingresos - a.ingresos);
  };
  const licSel = lic.filter(v => enPeriodo(v.ym));
  const equSel = equ.filter(e => enPeriodo(e.ym));

  // Concentración: qué parte del ingreso acumulan los clientes, del que más paga al que menos
  const porCliente = new Map();
  for (const f of [...licSel, ...equSel]) {
    const id = String(f.customerId || '').trim();
    if (id) porCliente.set(id, (porCliente.get(id) || 0) + num(f.precioVenta));
  }
  const pagos = [...porCliente.values()].filter(v => v > 0).sort((a, b) => b - a);
  const sumaPagos = pagos.reduce((s, v) => s + v, 0);
  const concentracion = {
    clientes: pagos.length,
    porCliente: pagos.length ? Math.round(sumaPagos / pagos.length) : 0,
    curva: pagos.length < 5 ? [] : Array.from({ length: 10 }, (_, i) => {
      const n = Math.max(1, Math.round(((i + 1) / 10) * pagos.length));
      return { pctClientes: (i + 1) * 10, clientes: n, pctIngresos: pct(pagos.slice(0, n).reduce((s, v) => s + v, 0), sumaPagos) };
    }),
  };

  const activos = cerrados.filter(m => m.ingresos > 0 || m.costos > 0);
  // Un mes en curso ya puede ser el mejor; el peor o el promedio, no: está a medias
  const mejor = serie.filter(m => m.ingresos > 0 || m.costos > 0).reduce((a, m) => (!a || m.ganancia > a.ganancia ? m : a), null);
  const peor = activos.reduce((a, m) => (!a || m.ganancia < a.ganancia ? m : a), null);
  // Primer mes desde el que lo acumulado ya no vuelve a ser negativo
  const ultimoNegativo = serie.reduce((u, m, i) => (m.acumulado < 0 ? i : u), -1);

  return {
    opciones: {
      lineas: Object.values(LINEAS),
      anios: [...new Set([...ventas, ...equipos, ...costos].map(claveMes).filter(Boolean).map(ym => ym.slice(0, 4)).concat(inicio ? String(periodo.anioActual) : []))].sort().reverse(),
    },
    serie, anual, totales, comparacion,
    promedioMensual: activos.length ? Math.round(sumar(activos).ganancia / activos.length) : null,
    mesesCerrados: activos.length,
    mejorMes: mejor && { mes: mejor.mes, ganancia: mejor.ganancia },
    peorMes: peor && { mes: peor.mes, ganancia: peor.ganancia },
    retorno: {
      porPeso: totales.costos > 0 ? Math.round((totales.ganancia / totales.costos) * 100) / 100 : null,
      tir: tir(cerrados.map(m => m.ganancia)),
      recuperacion: ultimoNegativo >= 0 && serie[ultimoNegativo + 1] ? serie[ultimoNegativo + 1].mes : null,
      siempreEnVerde: serie.length > 0 && ultimoNegativo < 0,
    },
    planes: agrupar(licSel, v => nombrePlan(v.tipoPlan)).map(({ nombre, ingresos, unidades }) => ({ nombre, ingresos, ventas: unidades })),
    tiposEquipo: agrupar(equSel, e => String(e.tipoFire || '').trim() || 'Sin clasificar')
      .map(t => ({ ...t, ganancia: t.ingresos - t.costo, margen: pct(t.ingresos - t.costo, t.ingresos) })),
    concentracion,
    distribuido: repartirPorMeses(lic, enPeriodo, periodo),
    equiposSinCosto: { total: equSel.length, sinCosto: equSel.filter(e => !(num(e.costo) > 0)).length },
  };
}

async function analisisFinanciero(filtros = {}) {
  const tablas = await enCache('finanzas', async () => {
    const [ventas, equipos, costos] = await Promise.all([
      Venta.findAll({ attributes: ['anio', 'mes', 'precioVenta', 'tipoPago', 'tipoPlan', 'customerId', 'fecha'], raw: true }),
      VentaEquipo.findAll({ attributes: ['anio', 'mes', 'precioVenta', 'costo', 'tipoFire', 'itemQuantity', 'customerId', 'fecha'], raw: true }),
      CostoPantalla.findAll({ attributes: ['anio', 'mes', 'costoCOP', 'impuesto4x100COP', 'trm', 'fecha'], raw: true }),
    ]);
    return { ventas, equipos, costos };
  });
  return calcularFinanzas(tablas, filtros);
}

module.exports = { analisisFinanciero, calcularFinanzas, claveMes, diaDe, leerFiltros, tir };
