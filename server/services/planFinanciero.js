// Gastos y metas: ¿cuánto queda de verdad, cómo voy este mes y alcanza la caja?
//
//   · Ganancia real → ganancia de Análisis Financiero (ingresos − recargas −
//     costo de equipos) − los gastos registrados aquí.
//   · Meta          → ingresos del mes (licencias + equipos) y activaciones.
//   · Caja 90 días  → entra: renovaciones esperadas al valor del último pago ×
//     la probabilidad de renovar vista en el último año. Sale: gastos y packs de
//     créditos que harán falta. No suma ventas nuevas, equipos, deudas ni
//     clientes ya vencidos: es una estimación prudente.
const { bajasConVentas } = require('./analisisBajas');
const { Planificador, Venta, CostoPantalla, CuentaPadre, GastoFijo, MetaMes, Setting } = require('../models');
const { analisisFinanciero, claveMes } = require('./finanzas');
const { mesesDePlan } = require('./retencion');
const { buscarUltimosPagos } = require('../utils/ultimosPagos');
const { varianteDe, calcDias, esCortesia } = require('../utils/planificadorAlerta');
const { sumarMeses } = require('../utils/validaciones');
const { esPago } = require('../utils/ingresos');
const { todayStr } = require('../utils/dateUtils');

const CATEGORIAS = ['Internet y servicios', 'Publicidad', 'Sueldos y pagos a personas', 'Arriendo', 'Herramientas y suscripciones', 'Impuestos y contador', 'Transporte', 'Otros'];
const FRECUENCIAS = [0, 1, 2, 3, 6, 12];
const DIAS_CAJA = 90;
const DIAS_GRACIA = 45;        // pagar hasta 45 días después del vencimiento cuenta como renovar
const MIN_CASOS = 20;          // con menos vencimientos se usa la tasa general
const CREDITOS_POR_CUENTA = 6; // igual que Proyección de Recargas
const CREDITOS_INICIALES = 27; // valor por defecto de esa misma página
const CLAVE_CREDITOS = 'saldoCreditosCuentasPadre';
const CLAVE_CAJA = 'cajaSaldo';

const num = (v) => Number(v) || 0;
const indiceMes = (ym) => Number(ym.slice(0, 4)) * 12 + Number(ym.slice(5, 7)) - 1;
const mesDe = (i) => `${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`;
const masMeses = (ym, n) => mesDe(indiceMes(ym) + n);
const diaMas = (fecha, n) => {
  const [a, m, d] = fecha.split('-').map(Number);
  return new Date(a, m - 1, d + n).toLocaleDateString('en-CA');
};

// ── Gastos ───────────────────────────────────────────────────────────────
function sePagaEn(g, ym) {
  if (ym < g.desde || (g.hasta && ym > g.hasta)) return false;
  if (!g.cadaMeses) return ym === g.desde;
  return (indiceMes(ym) - indiceMes(g.desde)) % g.cadaMeses === 0;
}
const gastosDelMes = (gastos, ym) => gastos.filter(g => sePagaEn(g, ym)).reduce((s, g) => s + num(g.monto), 0);
function fechaPago(g, ym) {
  const [a, m] = ym.split('-').map(Number);
  return `${ym}-${String(Math.min(g.dia, new Date(a, m, 0).getDate())).padStart(2, '0')}`;
}
// Primer pago desde `ym` respetando el ciclo (un gasto anual sigue en su mes)
function proximoMes(g, ym) {
  if (!g.cadaMeses || ym <= g.desde) return g.desde;
  return masMeses(g.desde, Math.ceil((indiceMes(ym) - indiceMes(g.desde)) / g.cadaMeses) * g.cadaMeses);
}

// ── Probabilidad de renovar ──────────────────────────────────────────────
const familia = (p) => (/semestral/i.test(p) ? 'semestral' : /mensual/i.test(p) ? 'mensual' : /anual/i.test(p) ? 'anual' : 'otros');
// De los planes que vencieron en el último año, cuántos tuvieron otro pago del
// mismo cliente y cuenta hasta 45 días después de vencer.
function tasasRenovacion(ventas, hoy = todayStr()) {
  const porCuenta = new Map();
  for (const v of ventas) {
    const cliente = String(v.customerId || '').trim(), cuenta = String(v.nickname || v.idPantalla || '').trim().toLowerCase();
    if (!v.fecha || !(num(v.precioVenta) > 0) || (!cliente && !cuenta)) continue;
    const k = `${cliente}|${cuenta}`;
    if (!porCuenta.has(k)) porCuenta.set(k, []);
    porCuenta.get(k).push({ fecha: String(v.fecha).slice(0, 10), plan: v.tipoPlan });
  }
  const g = { general: { casos: 0, renovaron: 0 } };
  const limite = diaMas(hoy, -DIAS_GRACIA), desde = diaMas(limite, -365);
  for (const pagos of porCuenta.values()) {
    for (const p of pagos) {
      const fin = sumarMeses(p.fecha, mesesDePlan(p.plan));
      if (!fin || fin > limite || fin < desde) continue;
      const tope = diaMas(fin, DIAS_GRACIA);
      const renovo = pagos.some(o => o.fecha > p.fecha && o.fecha <= tope);
      const f = familia(p.plan);
      g[f] = g[f] || { casos: 0, renovaron: 0 };
      for (const x of [g.general, g[f]]) { x.casos += 1; if (renovo) x.renovaron += 1; }
    }
  }
  const general = g.general.casos >= MIN_CASOS ? g.general.renovaron / g.general.casos : null;
  return {
    casos: g.general.casos,
    general,
    // Sin historial suficiente no se inventa un descuento: se avisa en pantalla
    de: (plan) => { const x = g[familia(plan)]; return x?.casos >= MIN_CASOS ? x.renovaron / x.casos : general ?? 1; },
  };
}

// ── Caja ─────────────────────────────────────────────────────────────────
// Un mismo pago puede cubrir varias pantallas: se cuenta una vez, en la primera
// que vence. Un plan mensual vuelve a vencer dentro de los 90 días.
function entradasEsperadas({ pantallas, pagos, tasas, hoy, dias = DIAS_CAJA }) {
  const fin = diaMas(hoy, dias - 1);
  const grupos = new Map();
  let sinPago = 0, vencidas = 0;
  const vencidosContados = new Set();
  for (const p of pantallas) {
    const variante = varianteDe(p);
    if (variante === 'libre' || esCortesia(p.cortesia) || esCortesia(p.alertaReal)) continue;
    const vence = String(p.duracionReal || p.finalizacion || '').slice(0, 10);
    if (!vence || vence > fin) continue;
    const pago = pagos.get(p.idPantalla);
    if (!(num(pago?.precioVenta) > 0)) { if (vence >= hoy) sinPago += num(p.pantallas) || 1; continue; }
    if (vence < hoy) {
      if (!vencidosContados.has(pago.idVM)) { vencidosContados.add(pago.idVM); vencidas += num(pago.precioVenta); }
      continue;
    }
    const g = grupos.get(pago.idVM);
    if (!g || vence < g.vence) grupos.set(pago.idVM, { vence, monto: num(pago.precioVenta), plan: pago.tipoPlan });
  }
  const eventos = [];
  for (const g of grupos.values()) {
    const prob = tasas.de(g.plan), meses = mesesDePlan(g.plan);
    let acumulada = prob;
    // Para volver a cobrarle, tuvo que haber renovado las veces anteriores
    for (let k = 1, f = g.vence; f <= fin; f = sumarMeses(g.vence, meses * k), k += 1, acumulada *= prob) {
      eventos.push({ fecha: f, posible: g.monto, esperado: g.monto * acumulada });
    }
  }
  return { eventos, sinPago, vencidas };
}

// Días en que no alcanzan los créditos y hay que comprar un pack de 100
function recargasEsperadas({ cuentas, costos, creditos, hoy, dias = DIAS_CAJA }) {
  const fin = diaMas(hoy, dias - 1);
  const validos = costos.filter(c => num(c.creditos) > 0 && num(c.costoUSD) > 0);
  const totalCr = validos.reduce((s, c) => s + num(c.creditos), 0);
  const trm = costos.filter(c => num(c.trm) > 0 && c.fecha).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)))[0]?.trm || 0;
  const pack = totalCr > 0 ? Math.round((validos.reduce((s, c) => s + num(c.costoUSD), 0) / totalCr) * num(trm) * 100) : 0;
  let saldo = creditos;
  const eventos = [];
  const vencen = cuentas.map(c => String(c.fechaFin || '').slice(0, 10)).filter(f => f >= hoy && f <= fin).sort();
  for (const fecha of vencen) {
    if (saldo < CREDITOS_POR_CUENTA) { saldo += 100; eventos.push({ fecha, nombre: 'Pack de 100 créditos', tipo: 'recarga', monto: pack }); }
    saldo -= CREDITOS_POR_CUENTA;
  }
  return { eventos, cuentas: vencen.length, pack };
}

function armarCaja({ pantallas, pagos, tasas, cuentas, costos, creditos, gastos, saldo, hoy = todayStr(), dias = DIAS_CAJA }) {
  const fin = diaMas(hoy, dias - 1);
  const entra = entradasEsperadas({ pantallas, pagos, tasas, hoy, dias });
  const recargas = recargasEsperadas({ cuentas, costos, creditos, hoy, dias });
  const pagosGastos = [];
  for (let ym = hoy.slice(0, 7); ym <= fin.slice(0, 7); ym = masMeses(ym, 1)) {
    for (const g of gastos) {
      if (!sePagaEn(g, ym)) continue;
      const fecha = fechaPago(g, ym);
      if (fecha >= hoy && fecha <= fin) pagosGastos.push({ fecha, nombre: g.nombre, tipo: 'gasto', monto: num(g.monto) });
    }
  }
  const salidas = [...pagosGastos, ...recargas.eventos].sort((a, b) => a.fecha.localeCompare(b.fecha));

  const semanas = [];
  for (let i = 0; i < dias; i += 7) {
    semanas.push({ desde: diaMas(hoy, i), hasta: diaMas(hoy, Math.min(i + 6, dias - 1)), entra: 0, posible: 0, gastos: 0, recargas: 0 });
  }
  const semanaDe = (f) => semanas.find(s => f <= s.hasta);
  for (const e of entra.eventos) { const s = semanaDe(e.fecha); s.entra += e.esperado; s.posible += e.posible; }
  for (const e of salidas) semanaDe(e.fecha)[e.tipo === 'gasto' ? 'gastos' : 'recargas'] += e.monto;
  let acumulado = num(saldo?.monto);
  for (const s of semanas) {
    for (const k of ['entra', 'posible', 'gastos', 'recargas']) s[k] = Math.round(s[k]);
    s.sale = s.gastos + s.recargas;
    acumulado += s.entra - s.sale;
    s.saldo = acumulado;
  }
  const suma = (k) => semanas.reduce((t, s) => t + s[k], 0);
  const peor = semanas.reduce((a, s) => (!a || s.saldo < a.saldo ? s : a), null);
  return {
    dias, desde: hoy, hasta: fin, semanas, salidas, saldo,
    totales: { entra: suma('entra'), posible: suma('posible'), gastos: suma('gastos'), recargas: suma('recargas'), sale: suma('sale'), queda: acumulado },
    peorSemana: { desde: peor.desde, saldo: peor.saldo },
    primeraEnRojo: semanas.find(s => s.saldo < 0)?.desde || null,
    renovacion: { tasa: tasas.general == null ? null : Math.round(tasas.general * 100), casos: tasas.casos },
    fuera: { sinPago: entra.sinPago, vencidas: Math.round(entra.vencidas) },
    recargas: { cuentas: recargas.cuentas, pack: recargas.pack, packs: recargas.eventos.length },
    entradas: entra.eventos,
  };
}

// ── Mes en curso, meta y ganancia real ───────────────────────────────────
function resumenMeses({ serie, gastos, metas, activaciones, renovaciones = {}, recuperados = {}, caja, hoy = todayStr() }) {
  const mes = hoy.slice(0, 7);
  const fila = (ym) => serie.find(m => m.mes === ym) || { mes: ym, ingresos: 0, costos: 0, ganancia: 0 };
  const inicio = gastos.map(g => g.desde).sort()[0] || null;
  const conGastos = (m) => {
    const g = gastosDelMes(gastos, m.mes);
    return { mes: m.mes, ingresos: m.ingresos, costos: m.costos, gastos: g, ganancia: m.ganancia, real: m.ganancia - g, parcial: m.mes === mes };
  };
  // Antes del primer gasto registrado no se sabe la ganancia real: no se muestra
  const meses = [];
  if (inicio) for (let ym = inicio > masMeses(mes, -11) ? inicio : masMeses(mes, -11); ym <= mes; ym = masMeses(ym, 1)) meses.push(conGastos(fila(ym)));

  const cerrados = serie.filter(m => m.mes < mes && m.ingresos > 0);
  const ultimos = (n) => cerrados.filter(m => m.mes >= masMeses(mes, -n));
  const seis = ultimos(6), tres = ultimos(3);
  const ing6 = seis.reduce((s, m) => s + m.ingresos, 0);
  const margen = ing6 > 0 ? seis.reduce((s, m) => s + m.ganancia, 0) / ing6 : null;
  // Promedio mensual: un gasto anual pesa la doceava parte. Los únicos no cuentan.
  const vigentes = gastos.filter(g => g.cadaMeses && g.desde <= mes && (!g.hasta || g.hasta >= mes));
  const gastoMensual = Math.round(vigentes.reduce((s, g) => s + num(g.monto) / g.cadaMeses, 0));

  const actual = conGastos(fila(mes));
  const [a, m, d] = hoy.split('-').map(Number);
  const diasRestantes = new Date(a, m, 0).getDate() - d + 1; // incluye hoy
  const porRenovar = Math.round(caja.entradas.filter(e => e.fecha.slice(0, 7) === mes).reduce((s, e) => s + e.esperado, 0));
  const meta = metas.find(x => x.mes === mes) || null;
  return {
    actual: { ...actual, diasRestantes, activaciones: activaciones[mes] || 0, renovaciones: renovaciones[mes] || 0, recuperados: recuperados[mes] || 0, porRenovar, cierreEsperado: actual.ingresos + porRenovar },
    meta: meta && { ingresos: meta.ingresos, activaciones: meta.activaciones, renovaciones: meta.renovaciones ?? null, recuperados: meta.recuperados ?? null },
    referencia: {
      promedio3: tres.length ? Math.round(tres.reduce((s, x) => s + x.ingresos, 0) / tres.length) : null,
      anioAnterior: serie.find(x => x.mes === masMeses(mes, -12))?.ingresos || null,
      ...Object.fromEntries([['activaciones3', activaciones], ['renovaciones3', renovaciones], ['recuperados3', recuperados]].map(([k, de]) => [k, tres.length ? Math.round(tres.reduce((s, x) => s + (de[x.mes] || 0), 0) / tres.length) : null])),
    },
    gastoMensual,
    equilibrio: margen > 0 && gastoMensual > 0 ? Math.round(gastoMensual / margen) : null,
    margen: margen == null ? null : Math.round(margen * 1000) / 10,
    meses,
    metasIngresos: Object.fromEntries(metas.filter(x => x.ingresos > 0).map(x => [x.mes, x.ingresos])), // para dibujarla en las gráficas por mes
    historialMetas: metas.filter(x => x.mes < mes).sort((x, y) => y.mes.localeCompare(x.mes)).slice(0, 12)
      .map(x => ({ mes: x.mes, meta: x.ingresos, metaActivaciones: x.activaciones, ingresos: fila(x.mes).ingresos, activaciones: activaciones[x.mes] || 0,
        metaRenovaciones: x.renovaciones ?? null, renovaciones: renovaciones[x.mes] || 0, metaRecuperados: x.recuperados ?? null, recuperados: recuperados[x.mes] || 0 })),
  };
}

// Clientes que se habían ido y volvieron a pagar, por el mes del primer pago al
// volver (misma regla de Análisis de Bajas). Cada cliente cuenta una vez al mes.
function recuperadosPorMes(filas) {
  const meses = {};
  for (const f of filas) {
    if (!f.fechaRegreso || f.categoria === 'cambio_cuenta') continue;
    (meses[f.fechaRegreso.slice(0, 7)] ||= new Set()).add(f.customerId);
  }
  return Object.fromEntries(Object.entries(meses).map(([m, s]) => [m, s.size]));
}

function leerSaldo(texto) {
  try { const s = JSON.parse(texto); return Number.isFinite(s.monto) ? s : null; } catch { return null; }
}

async function planFinanciero() {
  const [finanzas, pantallas, ventas, cuentas, costos, gastos, metas, credito, caja, bajas] = await Promise.all([
    analisisFinanciero({}),
    Planificador.findAll({ attributes: ['idPantalla', 'nombre', 'apellido', 'customerId', 'nickname', 'pantallas', 'duracionReal', 'finalizacion', 'cortesia', 'alertaReal'], raw: true }),
    Venta.findAll({ attributes: ['customerId', 'nickname', 'idPantalla', 'fecha', 'anio', 'mes', 'precioVenta', 'tipoPlan', 'tipoPago'], raw: true }),
    CuentaPadre.findAll({ attributes: ['fechaFin'], raw: true }),
    CostoPantalla.findAll({ attributes: ['creditos', 'costoUSD', 'trm', 'fecha'], raw: true }),
    GastoFijo.findAll({ order: [['nombre', 'ASC']], raw: true }),
    MetaMes.findAll({ raw: true }),
    Setting.findByPk(CLAVE_CREDITOS, { raw: true }),
    Setting.findByPk(CLAVE_CAJA, { raw: true }),
    bajasConVentas(),
  ]);
  const activaciones = {}, renovaciones = {};
  for (const v of ventas) {
    const cuenta = /^activ/i.test(v.tipoPago || '') ? activaciones : /^renov/i.test(v.tipoPago || '') ? renovaciones : null;
    if (!cuenta || !esPago(v)) continue;
    const ym = claveMes(v);
    if (ym) cuenta[ym] = (cuenta[ym] || 0) + 1;
  }
  const recuperados = recuperadosPorMes(bajas);
  const enVentana = pantallas.filter(p => { const d = calcDias(p.duracionReal || p.finalizacion); return d != null && d < DIAS_CAJA; });
  const creditos = credito?.value != null && Number.isFinite(Number(credito.value)) ? Number(credito.value) : CREDITOS_INICIALES;
  const armada = armarCaja({
    pantallas: enVentana, pagos: await buscarUltimosPagos(enVentana), tasas: tasasRenovacion(ventas),
    cuentas, costos, creditos, gastos, saldo: leerSaldo(caja?.value),
  });
  const resumen = resumenMeses({ serie: finanzas.serie, gastos, metas, activaciones, renovaciones, recuperados, caja: armada });
  const { entradas: _entradas, ...cajaResumida } = armada;
  return { categorias: CATEGORIAS, mes: todayStr().slice(0, 7), gastos, ...resumen, caja: cajaResumida };
}

module.exports = {
  CATEGORIAS, FRECUENCIAS, CLAVE_CAJA, planFinanciero, armarCaja, entradasEsperadas, recargasEsperadas, recuperadosPorMes, resumenMeses, tasasRenovacion,
  sePagaEn, gastosDelMes, proximoMes, masMeses, diaMas,
};
