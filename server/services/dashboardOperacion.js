// Indicadores operativos del Dashboard — una sola definición para todo el
// tablero (tarjetas, centro de alertas y paneles de vencidas / por vencer):
//
//   · Libre      → pantalla sin cliente (nickname "libre" o sin nombre/nickname)
//   · Vencida    → días al fin de plan ≤ 0 (vence hoy cuenta como vencida)
//   · Por vencer → 1..DIAS_ALERTA días (excluye cortesías)
//   · Cortesía   → pantalla de cortesía vigente
// Es la misma regla de la UI del Planificador (utils/planificadorAlerta.varianteDe).
//
// Cada indicador se informa en PANTALLAS y en CLIENTES (un cliente con varias
// pantallas vencidas cuenta una vez), y la deuda se separa en COP y USD.
const { Planificador, InventarioEquipo, VentaEquipo } = require('../models');
const { buscarUltimosPagos } = require('../utils/ultimosPagos');
const { DIAS_ALERTA, calcDias, estadoFromDias, varianteDe } = require('../utils/planificadorAlerta');

const ATR = [
  'idPantalla', 'cuentaId', 'cuenta', 'nombre', 'apellido', 'customerId', 'nickname', 'pantallas',
  'duracionReal', 'finalizacion', 'tipoPlan', 'cortesia', 'alertaReal', 'debe', 'montoDebe', 'montoDebeUSD',
];

const claveCliente = (p) => {
  const id = String(p.customerId || '').trim();
  if (id) return `c:${id}`;
  const nick = String(p.nickname || '').trim().toLowerCase();
  return nick ? `n:${nick}` : `p:${p.idPantalla}`;
};

// Campos que necesitan los paneles (CategoryPanel) — sin datos de acceso
function filaPanel(p, dias) {
  const estado = estadoFromDias(dias);
  return {
    idPantalla: p.idPantalla, cuentaId: p.cuentaId, cuenta: p.cuenta,
    nombre: p.nombre, apellido: p.apellido, customerId: p.customerId, nickname: p.nickname,
    pantallas: p.pantallas, duracionReal: p.duracionReal, finalizacion: p.finalizacion,
    tipoPlan: p.tipoPlan, cortesia: !!p.cortesia, debe: !!p.debe,
    montoDebe: p.montoDebe, montoDebeUSD: p.montoDebeUSD,
    estado, estadoReal: estado, diasRestantes: dias,
  };
}

async function inventarioEquipos() {
  const items = await InventarioEquipo.findAll({
    attributes: ['idInventario', 'serie', 'cantidad', 'estado'],
    include: [{ model: VentaEquipo, as: 'venta', attributes: ['idVM'], required: false }],
  });
  let total = 0, disponibles = 0;
  for (const i of items) {
    const unidades = i.serie ? 1 : Math.max(1, Number(i.cantidad) || 1);
    total += unidades;
    if (i.serie && !i.venta && String(i.estado || '').toLowerCase() !== 'vendido') disponibles += 1;
  }
  return { total, disponibles, vendidos: total - disponibles };
}

// Días que cubre la "Guía de renovaciones" del Dashboard (hoy + 13)
const DIAS_GUIA = 14;

const fechaLocal = (offset) => {
  const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + offset);
  return d.toLocaleDateString('en-CA'); // YYYY-MM-DD en hora local (Bogotá)
};

// Guía: una columna por día con los clientes cuyo plan termina ese día
// (un cliente con varias pantallas el mismo día aparece una vez). `valor` es lo
// que entraría si todos renuevan por lo mismo que pagaron la última vez; las
// que no tienen un pago registrado se cuentan en `sinPago` y no suman.
function armarGuia(entradas, pagos) {
  const yaSumados = new Set(); // un mismo pago puede cubrir varias pantallas
  const dias = Array.from({ length: DIAS_GUIA }, (_, i) => ({ fecha: fechaLocal(i), dias: i, pantallas: 0, valor: 0, sinPago: 0, clientes: [] }));
  const indice = new Map();
  for (const { p, dias: d } of entradas) {
    const dia = dias[d];
    const n = Number(p.pantallas) || 1;
    dia.pantallas += n;
    const pago = pagos.get(p.idPantalla);
    if (!(Number(pago?.precioVenta) > 0)) dia.sinPago += n;
    else if (!yaSumados.has(pago.idVM)) { yaSumados.add(pago.idVM); dia.valor += Number(pago.precioVenta); }
    const clave = `${d}|${claveCliente(p)}`;
    let c = indice.get(clave);
    if (!c) {
      c = {
        nombre: [p.nombre, p.apellido].filter(Boolean).join(' ').trim() || p.nickname || p.idPantalla,
        customerId: p.customerId || null,
        nicknames: [],
        pantallas: 0,
        debe: false,
      };
      indice.set(clave, c);
      dia.clientes.push(c);
    }
    c.pantallas += n;
    if (p.nickname && !c.nicknames.includes(p.nickname)) c.nicknames.push(p.nickname);
    if (p.debe) c.debe = true;
  }
  for (const dia of dias) dia.clientes.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  return dias;
}

async function indicadoresOperacion({ diasAlerta = DIAS_ALERTA } = {}) {
  const [filas, equipos] = await Promise.all([
    Planificador.findAll({ attributes: ATR, raw: true }),
    inventarioEquipos(),
  ]);

  const vencidas = [], porVencer = [];
  const clientesVencidos = new Set(), clientesPorVencer = new Set(), clientesActivos = new Set(), clientesDeuda = new Set();
  let pantallas = 0, ocupadas = 0, libres = 0, cortesias = 0, venceHoy = 0, deudaCOP = 0, deudaUSD = 0;
  const paraGuia = [];

  for (const p of filas) {
    const n = Number(p.pantallas) || 0;
    pantallas += n;
    const variante = varianteDe(p, diasAlerta);
    if (variante === 'libre') { libres += n; continue; }
    ocupadas += n;
    const cliente = claveCliente(p);
    clientesActivos.add(cliente);
    const dias = calcDias(p.duracionReal || p.finalizacion);
    if (variante !== 'cortesia' && dias != null && dias >= 0 && dias < DIAS_GUIA) paraGuia.push({ p, dias });
    if (variante === 'vencido') {
      vencidas.push(filaPanel(p, dias)); clientesVencidos.add(cliente);
      if (dias === 0) venceHoy += 1;
    } else if (variante === 'alerta') {
      porVencer.push(filaPanel(p, dias)); clientesPorVencer.add(cliente);
    } else if (variante === 'cortesia') {
      cortesias += 1;
    }
    if (p.debe) {
      clientesDeuda.add(cliente);
      deudaCOP += Number(p.montoDebe) || 0;
      deudaUSD += Number(p.montoDebeUSD) || 0;
    }
  }
  // Un cliente con una pantalla vencida y otra por vencer se cuenta como vencido
  for (const c of clientesVencidos) clientesPorVencer.delete(c);

  const pagos = await buscarUltimosPagos(paraGuia.map(({ p }) => p));
  const porDias = (a, b) => (a.diasRestantes ?? Infinity) - (b.diasRestantes ?? Infinity);
  vencidas.sort(porDias); porVencer.sort(porDias);
  return {
    diasAlerta,
    pantallas: { total: pantallas, ocupadas, libres, cortesias },
    // Capacidad instalada = pantallas configuradas en las cuentas padre
    capacidad: { total: pantallas, ocupadas, libres, pctOcupacion: pantallas > 0 ? Math.round((ocupadas / pantallas) * 100) : 0 },
    clientes: { activos: clientesActivos.size },
    vencidas: { pantallas: vencidas.length, clientes: clientesVencidos.size, venceHoy },
    porVencer: { pantallas: porVencer.length, clientes: clientesPorVencer.size },
    deuda: { clientes: clientesDeuda.size, cop: Math.round(deudaCOP), usd: Math.round(deudaUSD * 100) / 100 },
    equipos,
    listas: { vencidas, porVencer },
    guia: armarGuia(paraGuia, pagos),
  };
}

module.exports = { indicadoresOperacion, claveCliente, DIAS_GUIA };
