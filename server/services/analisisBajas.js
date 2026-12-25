// Análisis de Bajas: ¿por qué se van los clientes, cuándo, cuánto cuesta y
// cuántos vuelven?
//
// Reglas:
//   · Motivo        → categoría del catálogo (utils/motivosBaja.js); las bajas
//                     sin motivo se cuentan aparte, nunca se reparten.
//   · Ingreso perdido → valor mensual de la última venta del cliente antes de
//                     la baja (precio ÷ meses del plan). Estimado por baja.
//   · Vida          → meses entre la primera "Activacion Pantalla" del cliente
//                     y la fecha de baja.
//   · Recuperado    → el cliente volvió a comprar (venta no cortesía) después
//                     de la fecha de baja.
//   · "Cambio de cuenta o de pantalla" es un movimiento interno: se muestra,
//     pero no cuenta como cliente perdido en los indicadores.
const { Baja, Venta } = require('../models');
const { MOTIVOS_BAJA, SIN_MOTIVO, categoriaMotivo } = require('../utils/motivosBaja');
const { mesesDePlan } = require('./retencion');
const { enCache } = require('../utils/cacheDashboard');

const ym = (f) => String(f || '').slice(0, 7);
const mesesEntre = (a, b) => {
  const [ya, ma, da] = String(a).slice(0, 10).split('-').map(Number);
  const [yb, mb, db] = String(b).slice(0, 10).split('-').map(Number);
  return (yb - ya) * 12 + (mb - ma) + (db - da) / 30;
};
const pct = (a, b) => (b > 0 ? Math.round((a / b) * 1000) / 10 : 0);
const hoyISO = () => new Date().toLocaleDateString('en-CA');
function sumarMeses(mes, n) {
  const [y, m] = mes.split('-').map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

const TRAMOS_VIDA = [
  { tramo: 'Menos de 1 mes', hasta: 1 },
  { tramo: '1 a 3 meses', hasta: 3 },
  { tramo: '3 a 6 meses', hasta: 6 },
  { tramo: '6 a 12 meses', hasta: 12 },
  { tramo: '1 a 2 años', hasta: 24 },
  { tramo: 'Más de 2 años', hasta: Infinity },
];

// Una fila por baja con su categoría de motivo, la última venta antes de la
// baja, la permanencia y si el cliente volvió. Base del análisis y del plan
// de retención (services/retencionBajas.js).
function filasDeBajas(bajas, ventas) {
  // Ventas por cliente, ordenadas
  const porCliente = new Map();
  for (const v of ventas) {
    if (!v.customerId || !v.fecha) continue;
    const id = String(v.customerId).trim();
    if (!porCliente.has(id)) porCliente.set(id, []);
    porCliente.get(id).push(v);
  }
  for (const l of porCliente.values()) l.sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)));

  // Incluye también las bajas sin fecha (fechaBaja null): el análisis las
  // descarta, pero las listas (retención y clasificación) las muestran todas.
  return bajas.map(b => {
    const cat = categoriaMotivo(b.motivo);
    const id = String(b.customerId || '').trim();
    const fb = b.fechaBaja ? String(b.fechaBaja).slice(0, 10) : null;
    const vs = porCliente.get(id) || [];
    const antes = vs.filter(v => (!fb || v.fecha <= fb) && v.tipoPago !== 'Cortesia');
    const ultima = antes[antes.length - 1];
    const activacion = vs.find(v => v.tipoPago === 'Activacion Pantalla');
    const vuelve = fb ? vs.find(v => v.fecha > fb && v.tipoPago !== 'Cortesia') : null;
    const vida = fb && activacion && activacion.fecha <= fb ? Math.max(0, mesesEntre(activacion.fecha, fb)) : null;
    return {
      id: b.id, idBaja: b.idBaja, nickname: b.nickname, nombre: [b.nombre, b.apellido].filter(Boolean).join(' ').trim() || null,
      customerId: id || null, fechaBaja: fb, mes: fb ? ym(fb) : null,
      pantallas: Number(b.pantallas) || 1, tipoPlan: b.tipoPlan || 'Sin plan', tipoCliente: String(b.tipoPantalla || '').trim() || 'Sin tipo', motivoTexto: b.motivo || null,
      observaciones: b.observaciones || null, devolucion: String(b.devolucion || '').trim().toUpperCase() === 'SI',
      categoria: cat.clave, categoriaNombre: cat.nombre,
      ingresoMensual: ultima ? Math.round((Number(ultima.precioVenta) || 0) / mesesDePlan(ultima.tipoPlan)) : 0,
      vidaMeses: vida == null ? null : Math.round(vida * 10) / 10,
      recuperado: !!vuelve,
      fechaRegreso: vuelve ? String(vuelve.fecha).slice(0, 10) : null,
      ultimaVenta: ultima ? { tipoPlan: ultima.tipoPlan || null, precioVenta: Number(ultima.precioVenta) || 0, fecha: String(ultima.fecha).slice(0, 10) } : null,
    };
  });
}

// Orden de las listas: la baja más reciente primero; a igual fecha, el código
// de baja más alto (BAJA161 antes que BAJA160); las que no tienen fecha, al final.
const numBaja = (f) => Number(String(f.idBaja || '').replace(/\D/g, '')) || 0;
function ordenRecientes(a, b) {
  if (a.fechaBaja !== b.fechaBaja) {
    if (!a.fechaBaja) return 1;
    if (!b.fechaBaja) return -1;
    return b.fechaBaja.localeCompare(a.fechaBaja);
  }
  return numBaja(b) - numBaja(a) || (b.id || 0) - (a.id || 0);
}

// Filtros de la página: dentro de cada uno vale cualquiera de las opciones
const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const FILTROS = {
  motivos: (f) => f.categoria,
  planes: (f) => f.tipoPlan,
  tipos: (f) => f.tipoCliente,
  anios: (f) => f.mes.slice(0, 4),
  meses: (f) => MESES[Number(f.mes.slice(5)) - 1],
  regreso: (f) => (f.recuperado ? 'Volvió' : 'No ha vuelto'),
};

function opcionesFiltros(filas) {
  const unicos = (k) => [...new Set(filas.map(FILTROS[k]))];
  const alfabetico = (k) => unicos(k).sort((a, b) => a.startsWith('Sin ') - b.startsWith('Sin ') || a.localeCompare(b, 'es'));
  const claves = unicos('motivos');
  return {
    motivos: [...MOTIVOS_BAJA, SIN_MOTIVO].filter(m => claves.includes(m.clave)).map(({ clave, nombre }) => ({ value: clave, label: nombre })),
    planes: alfabetico('planes'),
    tipos: alfabetico('tipos'),
    anios: unicos('anios').sort().reverse(),
    meses: MESES.filter(m => unicos('meses').includes(m)),
    regreso: unicos('regreso').sort().reverse(),
  };
}

const calcularAnalisisBajas = (bajas, ventas, opciones) => analizarFilas(filasDeBajas(bajas, ventas), opciones);

function analizarFilas(todas, { hoy = hoyISO(), filtros = {} } = {}) {
  const filas = todas.filter(f => f.fechaBaja);

  const sinFiltrar = filas.filter(f => f.categoria !== 'cambio_cuenta');
  const reales = sinFiltrar.filter(f => Object.entries(FILTROS).every(([k, valor]) => !filtros[k]?.length || filtros[k].includes(valor(f))));
  const desde12 = sumarMeses(ym(hoy), -12); // últimos 12 meses (incluye el mes en curso)
  const desde24 = sumarMeses(ym(hoy), -24);
  const ult12 = reales.filter(f => f.mes > desde12);
  const ant12 = reales.filter(f => f.mes > desde24 && f.mes <= desde12);

  // Por motivo (todas las bajas reales del período elegido en el cliente: se
  // entregan histórico y últimos 12 meses)
  const agrupar = (lista) => {
    const total = lista.length;
    const conMotivo = lista.filter(f => f.categoria !== 'sin_motivo').length;
    const cats = [...MOTIVOS_BAJA, SIN_MOTIVO].map(m => {
      const g = lista.filter(f => f.categoria === m.clave);
      return {
        clave: m.clave, nombre: m.nombre, bajas: g.length,
        // % sobre las bajas CON motivo (las sin motivo no reparten su peso)
        pctConMotivo: m.clave === 'sin_motivo' ? null : pct(g.length, conMotivo),
        pctTotal: pct(g.length, total),
        pantallas: g.reduce((s, f) => s + f.pantallas, 0),
        ingresoMensual: g.reduce((s, f) => s + f.ingresoMensual, 0),
        recuperados: g.filter(f => f.recuperado).length,
        pctRecuperados: pct(g.filter(f => f.recuperado).length, g.length),
        vidaPromedio: (() => { const v = g.filter(f => f.vidaMeses != null); return v.length ? Math.round((v.reduce((s, f) => s + f.vidaMeses, 0) / v.length) * 10) / 10 : null; })(),
      };
    }).filter(c => c.bajas > 0).sort((a, b) => (a.clave === 'sin_motivo') - (b.clave === 'sin_motivo') || b.bajas - a.bajas);
    return { total, conMotivo, pctConMotivo: pct(conMotivo, total), categorias: cats };
  };

  // Bajas por mes (24 meses) con motivo apilado (top 4 categorías + otros + sin motivo)
  const top = agrupar(reales).categorias.filter(c => c.clave !== 'sin_motivo').slice(0, 4).map(c => c.clave);
  // Con años elegidos, la ventana termina en la última baja de esos años
  const finMeses = filtros.anios?.length ? reales.reduce((m, f) => (f.mes > m ? f.mes : m), '') || ym(hoy) : ym(hoy);
  const porMes = [];
  for (let i = 23; i >= 0; i--) {
    const mes = sumarMeses(finMeses, -i);
    const g = reales.filter(f => f.mes === mes);
    const fila = { mes, bajas: g.length, ingresoPerdido: g.reduce((s, f) => s + f.ingresoMensual, 0) };
    for (const k of top) fila[k] = g.filter(f => f.categoria === k).length;
    fila.otros = g.filter(f => !top.includes(f.categoria) && f.categoria !== 'sin_motivo').length;
    fila.sin_motivo = g.filter(f => f.categoria === 'sin_motivo').length;
    porMes.push(fila);
  }

  // Vida antes de la baja
  const vidaDe = (lista) => {
    const conVida = lista.filter(f => f.vidaMeses != null);
    return TRAMOS_VIDA.map((t, i) => {
      const desde = i === 0 ? -1 : TRAMOS_VIDA[i - 1].hasta;
      const g = conVida.filter(f => f.vidaMeses > desde && f.vidaMeses <= t.hasta);
      return { tramo: t.tramo, bajas: g.length, pct: pct(g.length, conVida.length) };
    });
  };

  // Motivo según plan (solo bajas con motivo)
  const planesDe = (lista) => [...new Set(lista.map(f => f.tipoPlan))].sort().map(plan => {
    const g = lista.filter(f => f.tipoPlan === plan);
    const cm = g.filter(f => f.categoria !== 'sin_motivo');
    const fila = { plan, bajas: g.length, conMotivo: cm.length };
    for (const m of MOTIVOS_BAJA) fila[m.clave] = cm.filter(f => f.categoria === m.clave).length;
    return fila;
  });

  const suma = (l, k) => l.reduce((s, f) => s + f[k], 0);
  const resumir = (l) => {
    const conVida = l.filter(f => f.vidaMeses != null);
    const recuperados = l.filter(f => f.recuperado).length;
    return {
      bajas: l.length,
      pantallas: suma(l, 'pantallas'),
      ingresoPerdido: suma(l, 'ingresoMensual'),
      vidaPromedio: conVida.length ? Math.round((suma(conVida, 'vidaMeses') / conVida.length) * 10) / 10 : null,
      conVida: conVida.length,
      tempranas: conVida.filter(f => f.vidaMeses <= 6).length,
      recuperados,
      pctRecuperados: pct(recuperados, l.length),
      devoluciones: l.filter(f => f.devolucion).length,
    };
  };
  const agruparPor = (l, k) => [...new Set(l.map(f => f[k]))]
    .map(nombre => { const g = l.filter(f => f[k] === nombre); return { nombre, bajas: g.length, ingresoMensual: suma(g, 'ingresoMensual'), recuperados: g.filter(f => f.recuperado).length }; })
    .sort((a, b) => b.bajas - a.bajas);
  const periodo = (l) => ({ resumen: resumir(l), vida: vidaDe(l), porPlan: planesDe(l), porTipo: agruparPor(l, 'tipoCliente') });

  return {
    hoy,
    catalogo: MOTIVOS_BAJA.map(({ clave, nombre }) => ({ clave, nombre })),
    opciones: opcionesFiltros(sinFiltrar),
    totalSinFiltro: sinFiltrar.length,
    movimientosInternos: filas.length - sinFiltrar.length,
    bajasAnt12: ant12.length,
    porPeriodo: { ultimos12: periodo(ult12), historico: periodo(reales) },
    motivos: { ultimos12: agrupar(ult12), historico: agrupar(reales) },
    topMotivos: top,
    porMes,
    porAnio: agruparPor(reales.map(f => ({ ...f, anio: f.mes.slice(0, 4) })), 'anio').sort((a, b) => a.nombre - b.nombre),
    // Para clasificar: las más recientes primero. Lista de trabajo: no se filtra
    sinMotivo: todas.filter(f => f.categoria === 'sin_motivo').sort(ordenRecientes)
      .map(({ id, idBaja, nickname, nombre, fechaBaja, tipoPlan, observaciones, recuperado }) => ({ id, idBaja, nickname, nombre, fechaBaja, tipoPlan, observaciones, recuperado })),
  };
}

async function analisisBajas(opciones) {
  // Se guardan las filas ya cruzadas; cada combinación de filtros se calcula al vuelo
  const filas = await enCache('bajas-filas', async () => {
    const [bajas, ventas] = await Promise.all([
      Baja.findAll({ raw: true }),
      Venta.findAll({ attributes: ['customerId', 'fecha', 'tipoPago', 'tipoPlan', 'precioVenta'], raw: true }),
    ]);
    return filasDeBajas(bajas, ventas);
  });
  return analizarFilas(filas, opciones);
}

// Filtros que llegan en la URL como JSON: { motivos: ['economico'], … }.
// Devuelve null si el formato no es el esperado.
function leerFiltros(texto) {
  if (!texto) return {};
  try {
    const f = JSON.parse(texto);
    if (!f || typeof f !== 'object' || Array.isArray(f)) return null;
    const out = {};
    for (const k of Object.keys(FILTROS)) {
      if (f[k] === undefined) continue;
      if (!Array.isArray(f[k]) || f[k].some(v => typeof v !== 'string')) return null;
      out[k] = f[k];
    }
    return out;
  } catch {
    return null;
  }
}

module.exports = { analisisBajas, calcularAnalisisBajas, filasDeBajas, ordenRecientes, leerFiltros };
