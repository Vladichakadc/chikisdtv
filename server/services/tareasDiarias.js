// Lista diaria de tareas del Dashboard: a quién cobrarle, a quién recordarle la
// renovación y a quién llamar porque ya venció. Una tarjeta por CLIENTE (aunque
// tenga varias pantallas o varios motivos), en orden de prioridad y con el
// valor en juego. Una tarea sale de la lista cuando se contacta al cliente y
// vuelve sola cuando toca el siguiente paso.
const { Op } = require('sequelize');
const { Recordatorio } = require('../models');
const { filasPlanificador } = require('./filasPlanificador');
const { buscarUltimosPagos } = require('../utils/ultimosPagos');
const { DIAS_ALERTA, calcDias, varianteDe } = require('../utils/planificadorAlerta');
const { claveCliente } = require('./dashboardOperacion');

// Días que se espera antes de volver a insistir. Igual a DIAS_SEGUIMIENTO del
// cliente (planificador/renovacion.js), que define la secuencia de cobro.
const DIAS_SEGUIMIENTO = 3;
// Solo para ORDENAR deudas en dólares junto a las de pesos; nunca se muestra.
const COP_POR_USD_ORDEN = 4000;

const ATR = [
  'idPantalla', 'cuentaId', 'nombre', 'apellido', 'customerId', 'nickname', 'pantallas', 'inicioReal', 'duracionReal',
  'finalizacion', 'tipoPlan', 'cortesia', 'alertaReal', 'debe', 'montoDebe', 'montoDebeUSD', 'debeDesde',
];

const nombreDe = (p) => [p.nombre, p.apellido].filter(Boolean).join(' ').trim() || p.nickname || p.idPantalla;
const igual = (a, b) => String(a || '').trim() === String(b || '').trim();

// Etapa de la secuencia de cobro (espejo de etapaSugerida en el cliente)
function etapaDe(dias) {
  if (dias > 0) return 'antes';
  return dias > -DIAS_SEGUIMIENTO ? 'dia' : 'despues';
}

// Días de calendario desde un contacto (0 = hoy)
const diasDesde = (fecha) => -calcDias(new Date(fecha).toLocaleDateString('en-CA'));

// Prioridad: 1 = primero, 2 = después, 3 = si queda tiempo
function prioridadRenovacion(dias) {
  if (dias <= 1 && dias >= -7) return 1;
  if (dias <= 3 && dias >= -30) return 2;
  return 3;
}
const prioridadDeuda = (dias) => (dias != null && dias >= 30 ? 1 : 2);

/**
 * @param {object[]} filas          pantallas del Planificador
 * @param {Map} pagos               idPantalla → último pago (buscarUltimosPagos)
 * @param {object[]} recordatorios  contactos registrados (del más viejo al más nuevo)
 */
function armarTareas({ filas, pagos = new Map(), recordatorios = [], diasAlerta = DIAS_ALERTA }) {
  const porPantalla = new Map();
  for (const r of recordatorios) {
    if (!porPantalla.has(r.idPantalla)) porPantalla.set(r.idPantalla, []);
    porPantalla.get(r.idPantalla).push(r);
  }

  const clientes = new Map();
  for (const p of filas) {
    const variante = varianteDe(p, diasAlerta);
    if (variante === 'libre') continue;
    const dias = calcDias(p.duracionReal || p.finalizacion);
    // Una cortesía no se cobra aunque ya haya vencido
    const renovar = (variante === 'vencido' || variante === 'alerta') && !p.cortesia && dias != null;
    if (!renovar && !p.debe) continue;

    // Contactos de ESTE cliente: el cupo pudo ser de otra persona antes
    const contactos = (porPantalla.get(p.idPantalla) || [])
      .filter(r => (r.customerId && p.customerId ? igual(r.customerId, p.customerId) : igual(r.nickname, p.nickname)));
    const motivos = [];
    if (renovar) {
      const etapa = etapaDe(dias);
      // Solo cuentan los del ciclo actual: si renovó, la secuencia empieza de nuevo
      const ciclo = contactos.filter(r => r.tipo === 'renovacion' && igual(r.finPlanAlEnviar, p.duracionReal));
      const ultimo = ciclo[ciclo.length - 1] || null;
      const enviada = ciclo.some(r => (r.etapa || etapaDe(r.diasAlEnviar ?? 0)) === etapa);
      const insistir = etapa === 'despues' && ultimo && diasDesde(ultimo.createdAt) >= DIAS_SEGUIMIENTO;
      motivos.push({ tipo: dias < 0 ? 'llamar' : 'recordar', p, dias, etapa, ultimo, pendiente: !enviada || !!insistir, prioridad: prioridadRenovacion(dias) });
    }
    if (p.debe) {
      const cobros = contactos.filter(r => r.tipo === 'cobro');
      const ultimo = cobros[cobros.length - 1] || null;
      const desde = p.debeDesde ? -calcDias(p.debeDesde) : null;
      motivos.push({ tipo: 'cobrar', p, dias: desde, ultimo, pendiente: !ultimo || diasDesde(ultimo.createdAt) >= DIAS_SEGUIMIENTO, prioridad: prioridadDeuda(desde) });
    }
    const clave = claveCliente(p);
    if (!clientes.has(clave)) clientes.set(clave, []);
    clientes.get(clave).push(...motivos);
  }

  const pendientes = [], hechasHoy = [];
  let enEspera = 0;
  for (const [clave, motivos] of clientes) {
    const porHacer = motivos.filter(m => m.pendiente);
    if (porHacer.length) { pendientes.push(tarjeta(clave, porHacer, pagos)); continue; }
    const hoy = motivos.filter(m => m.ultimo && diasDesde(m.ultimo.createdAt) === 0);
    if (hoy.length) hechasHoy.push(tarjeta(clave, hoy, pagos));
    else enEspera += 1;
  }

  pendientes.sort((a, b) => a.prioridad - b.prioridad || b.orden - a.orden || a.nombre.localeCompare(b.nombre, 'es'));
  hechasHoy.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  const limpiar = ({ orden, ...t }) => t; // eslint-disable-line no-unused-vars
  const suma = (campo) => pendientes.reduce((s, t) => s + t[campo], 0);
  const cuenta = (tipo) => pendientes.filter(t => t.motivos.some(m => m.tipo === tipo)).length;
  return {
    pendientes: pendientes.map(limpiar),
    hechasHoy: hechasHoy.map(limpiar),
    enEspera,
    totales: {
      clientes: pendientes.length,
      cobrar: cuenta('cobrar'), recordar: cuenta('recordar'), llamar: cuenta('llamar'),
      renovacion: suma('renovacion'), deudaCOP: suma('deudaCOP'), deudaUSD: Math.round(suma('deudaUSD') * 100) / 100,
    },
    diasSeguimiento: DIAS_SEGUIMIENTO,
  };
}

function tarjeta(clave, motivos, pagos) {
  const p = motivos[0].p;
  const yaSumados = new Set(); // un mismo pago puede cubrir varias pantallas
  let renovacion = 0, sinPago = 0, deudaCOP = 0, deudaUSD = 0;
  for (const m of motivos) {
    if (m.tipo === 'cobrar') {
      deudaCOP += Number(m.p.montoDebe) || 0;
      deudaUSD += Number(m.p.montoDebeUSD) || 0;
      continue;
    }
    const pago = pagos.get(m.p.idPantalla);
    if (!(Number(pago?.precioVenta) > 0)) sinPago += 1;
    else if (!yaSumados.has(pago.idVM)) { yaSumados.add(pago.idVM); renovacion += Number(pago.precioVenta); }
  }
  const contactos = motivos.map(m => m.ultimo).filter(Boolean).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  return {
    clave,
    nombre: nombreDe(p),
    customerId: p.customerId || null,
    prioridad: Math.min(...motivos.map(m => m.prioridad)),
    renovacion, sinPago, deudaCOP, deudaUSD,
    orden: renovacion + deudaCOP + deudaUSD * COP_POR_USD_ORDEN,
    ultimoContacto: contactos[0] ? { fecha: contactos[0].createdAt, canal: contactos[0].canal } : null,
    motivos: motivos.map(m => ({
      tipo: m.tipo,
      dias: m.dias,                       // renovación: días al fin de plan · deuda: días que lleva debiendo
      etapa: m.etapa || null,
      idPantalla: m.p.idPantalla, nickname: m.p.nickname, customerId: m.p.customerId,
      nombre: m.p.nombre, apellido: m.p.apellido,
      pantallas: Number(m.p.pantallas) || 1,
      duracionReal: m.p.duracionReal, finalizacion: m.p.finalizacion,
      ...(m.tipo === 'cobrar' ? { montoDebe: m.p.montoDebe, montoDebeUSD: m.p.montoDebeUSD, debeDesde: m.p.debeDesde || null } : {}),
      contactoId: m.ultimo?.canal === 'manual' ? m.ultimo.id : null, // solo lo marcado a mano se puede desmarcar
    })),
  };
}

async function tareasDiarias() {
  const filas = await filasPlanificador(ATR);
  // Un ciclo de aviso va de 8 días antes de vencer en adelante; un año sobra
  const desde = new Date(); desde.setFullYear(desde.getFullYear() - 1);
  const [pagos, recordatorios] = await Promise.all([
    buscarUltimosPagos(filas.filter(p => ['vencido', 'alerta'].includes(varianteDe(p)))),
    Recordatorio.findAll({
      where: { tipo: { [Op.in]: ['renovacion', 'cobro'] }, createdAt: { [Op.gte]: desde } },
      order: [['createdAt', 'ASC'], ['id', 'ASC']],
    }),
  ]);
  return armarTareas({ filas, pagos, recordatorios: recordatorios.map(r => r.toJSON()) });
}

module.exports = { tareasDiarias, armarTareas, DIAS_SEGUIMIENTO };
