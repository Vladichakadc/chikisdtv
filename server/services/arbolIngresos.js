// Árbol de descomposición: ¿por qué cambió el ingreso? Compara dos períodos del
// mismo largo y abre la diferencia por el dato que se elija (plan, tipo de
// pago, país…). Cada grupo que se abre se vuelve a partir por otro dato.
//
// Reglas: el ingreso y el mes son los de Análisis Financiero (mes facturado,
// licencias y equipos). Con el mes en curso, el período anterior se corta en el
// mismo día. Los grupos siempre suman exactamente el cambio de donde salen.
const { Venta, VentaEquipo, TablaCliente } = require('../models');
const { claveMes, diaDe } = require('./finanzas');
const { familiaPlan, medioNormal } = require('./analisisPagos');
const { sumarMeses } = require('./retencion');
const { esPago } = require('../utils/ingresos');
const { enCache } = require('../utils/cacheDashboard');
const { getPeriodoActual } = require('../utils/dateUtils');

const txt = (v) => String(v ?? '').trim();
const mayus = (t) => (t ? t[0].toUpperCase() + t.slice(1).toLowerCase() : t);
const MAX_GRUPOS = 8;
// «Bogota», «BOGOTÁ» y «bogotá» son el mismo lugar: se usa la forma más escrita
const clave = (t) => txt(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const palabras = (t) => txt(t).toLowerCase().replace(/(^|\s)\S/g, x => x.toUpperCase());
function nombrador(valores) {
  const m = new Map();
  for (const v of valores.map(txt).filter(Boolean)) { const k = clave(v), n = palabras(v); if (!m.has(k)) m.set(k, new Map()); m.get(k).set(n, (m.get(k).get(n) || 0) + 1); }
  const elegido = new Map([...m].map(([k, l]) => [k, [...l].sort((a, b) => b[1] - a[1] || b[0].localeCompare(a[0], 'es'))[0][0]]));
  return (v) => elegido.get(clave(v)) || null;
}
// meses: cuántos; fin: 0 = hasta hoy, -1 = hasta el mes pasado completo
const PERIODOS = { mes: { meses: 1, fin: 0 }, cerrado: { meses: 1, fin: -1 }, tres: { meses: 3, fin: 0 }, doce: { meses: 12, fin: 0 } };
const DIMENSIONES = [['plan', 'Plan'], ['pago', 'Tipo de pago'], ['cliente', 'Tipo de cliente'], ['pais', 'País'], ['ciudad', 'Ciudad'], ['medio', 'Medio de pago'], ['canal', 'Cómo llegó'], ['persona', 'Cliente']];
const CLAVES = DIMENSIONES.map(([k]) => k);

function prepararFilas({ ventas, equipos, fichas }) {
  const ficha = new Map(fichas.map(f => [txt(f.customerId), f]));
  const pais = nombrador(fichas.map(f => f.pais)), ciudad = nombrador(fichas.map(f => f.ciudad));
  const fila = (r, propio) => {
    const f = ficha.get(txt(r.customerId)) || {}, ym = claveMes(r);
    if (!ym) return null;
    return {
      ym, dia: diaDe(r), monto: Number(r.precioVenta) || 0, ...propio,
      cliente: mayus(txt(f.tipoCliente)) || 'Sin tipo', pais: pais(f.pais) || 'Sin país', ciudad: ciudad(f.ciudad) || 'Sin ciudad',
      medio: medioNormal(r.medioPago), canal: mayus(txt(f.canal)) || (txt(f.referido) ? 'Referido' : 'Sin dato'),
      persona: [f.nombre || r.nombre, f.apellido || r.apellido].map(txt).filter(Boolean).join(' ') || txt(r.nickname) || 'Sin nombre',
    };
  };
  return [
    ...ventas.filter(esPago).map(v => fila(v, { plan: familiaPlan(v.tipoPlan), pago: /^renov/i.test(v.tipoPago || '') ? 'Renovaciones' : /^activ/i.test(v.tipoPago || '') ? 'Activaciones' : 'Otros pagos' })),
    ...equipos.map(e => fila(e, { plan: 'Equipos', pago: 'Venta de equipos' })),
  ].filter(Boolean);
}

function rangos({ periodo = 'doce', contra = 'anterior' }, hoy) {
  const { meses, fin } = PERIODOS[periodo] || PERIODOS.doce, ultimo = sumarMeses(hoy.mes, fin);
  const salto = contra === 'anio' ? 12 : meses, corte = fin === 0 ? hoy.dia : 31;
  const r = (k) => ({ desde: sumarMeses(ultimo, k - meses + 1), hasta: sumarMeses(ultimo, k), corte });
  return { ahora: r(0), antes: r(-salto) };
}
const dentro = (f, r) => f.ym >= r.desde && (f.ym < r.hasta || (f.ym === r.hasta && f.dia <= r.corte));

function medir(filas, r) {
  const t = { antes: 0, ahora: 0, pagosAntes: 0, pagosAhora: 0 };
  for (const f of filas) {
    if (dentro(f, r.ahora)) { t.ahora += f.monto; t.pagosAhora += 1; }
    if (dentro(f, r.antes)) { t.antes += f.monto; t.pagosAntes += 1; }
  }
  return { ...t, cambio: t.ahora - t.antes };
}
// Más (o menos) pagos, o pagos más grandes: las dos partes suman el cambio
function porQue({ antes, ahora, pagosAntes, pagosAhora, cambio }) {
  if (!pagosAntes || !pagosAhora) return null;
  const porPagos = Math.round((pagosAhora - pagosAntes) * (antes / pagosAntes + ahora / pagosAhora) / 2);
  return { porPagos, porValor: cambio - porPagos };
}

function descomponer(filas, opciones, hoy) {
  const r = rangos(opciones, hoy), camino = opciones.camino || [];
  let quedan = filas.filter(f => dentro(f, r.ahora) || dentro(f, r.antes));
  const niveles = [{ dim: null, valor: 'Todo el ingreso', ...medir(quedan, r) }];
  for (const { dim, valor } of camino) {
    quedan = quedan.filter(f => f[dim] === valor);
    niveles.push({ dim, valor, ...medir(quedan, r) });
  }
  const nodo = niveles.at(-1), usadas = new Set(camino.map(c => c.dim));
  const dimensiones = DIMENSIONES.filter(([k]) => !usadas.has(k)).map(([clave, nombre]) => {
    const g = new Map();
    for (const f of quedan) { if (!g.has(f[clave])) g.set(f[clave], []); g.get(f[clave]).push(f); }
    const todos = [...g].map(([valor, l]) => ({ valor, ...medir(l, r) })).sort((a, b) => Math.abs(b.cambio) - Math.abs(a.cambio) || b.ahora - a.ahora);
    // Uno solo que sobra se muestra: «Los demás (1)» no ahorra nada
    const corte = todos.length > MAX_GRUPOS + 1 ? MAX_GRUPOS : todos.length, resto = todos.slice(corte);
    const juntar = (k) => resto.reduce((s, x) => s + x[k], 0);
    return {
      clave, nombre, grupos: todos.slice(0, corte), total: todos.length,
      resto: resto.length ? { grupos: resto.length, ...Object.fromEntries(['antes', 'ahora', 'cambio', 'pagosAntes', 'pagosAhora'].map(k => [k, juntar(k)])) } : null,
    };
  });
  return { rangos: r, niveles, causa: porQue(nodo), dimensiones };
}

// Lo que llega en la URL; null si no tiene la forma esperada
function leerOpciones({ periodo, contra, camino }) {
  if (periodo && !PERIODOS[periodo]) return null;
  if (contra && !['anterior', 'anio'].includes(contra)) return null;
  let pasos = [];
  if (camino) { try { pasos = JSON.parse(camino); } catch { return null; } }
  if (!Array.isArray(pasos) || pasos.length > CLAVES.length) return null;
  if (pasos.some(p => !p || !CLAVES.includes(p.dim) || typeof p.valor !== 'string') || new Set(pasos.map(p => p.dim)).size !== pasos.length) return null;
  return { periodo: periodo || 'doce', contra: contra || 'anterior', camino: pasos.map(({ dim, valor }) => ({ dim, valor })) };
}

async function arbolIngresos(opciones) {
  const filas = await enCache('arbol-ingresos', async () => {
    const comunes = ['anio', 'mes', 'fecha', 'precioVenta', 'customerId', 'nombre', 'apellido', 'nickname', 'medioPago'];
    const [ventas, equipos, fichas] = await Promise.all([
      Venta.findAll({ attributes: [...comunes, 'tipoPago', 'tipoPlan'], raw: true }), VentaEquipo.findAll({ attributes: comunes, raw: true }),
      TablaCliente.findAll({ attributes: ['customerId', 'nombre', 'apellido', 'tipoCliente', 'pais', 'ciudad', 'canal', 'referido'], raw: true }),
    ]);
    return prepararFilas({ ventas, equipos, fichas });
  });
  const p = getPeriodoActual();
  return descomponer(filas, opciones, { mes: `${p.anioActual}-${String(p.mesActual).padStart(2, '0')}`, dia: p.dia || 31 });
}

module.exports = { arbolIngresos, descomponer, prepararFilas, leerOpciones, rangos };
