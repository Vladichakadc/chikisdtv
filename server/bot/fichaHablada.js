// Responde justo lo que se preguntó de un cliente, con los datos de su ficha.
const { fichaCliente } = require('../services/fichaCliente');
const { planDePantalla } = require('../services/filasPlanificador');
const { medioNormal } = require('../services/analisisPagos');
const { esPago } = require('../utils/ingresos');
const { categoriaMotivo } = require('../utils/motivosBaja');
const { calcDias } = require('../utils/planificadorAlerta');
const { computeGarantia } = require('../utils/garantia');
const { periodoDe, enPeriodo } = require('./entidades');
const { cop, deuda, dias, vence, ruta } = require('./texto');

const n = (k, uno, varios) => `${k} ${k === 1 ? uno : varios}`;
const hace = (d) => (d === 0 ? 'hoy' : `hace ${dias(d)}`);
const plan = (p) => String(p || '').trim() || 'plan sin registrar';
const fin = (p) => p.duracionReal || p.finalizacion;

const lista = (f) => f.pantallas.map(p => ({ titulo: p.idPantalla, detalle: `${p.nickname || 'sin nickname'} · hasta ${fin(p) || 'sin fecha'}` }));

const RESPUESTAS = {
  cuenta: (f, nombre) => (f.pantallas.length
    ? { texto: `${nombre} está en ${f.pantallas.length === 1 ? 'la pantalla' : 'las pantallas'} ${f.pantallas.map(p => p.idPantalla).join(', ')}.`, filas: lista(f) }
    : { texto: `${nombre} no tiene servicio activo.` }),
  al_dia: (f, nombre, s) => {
    const debe = deuda(f.deuda.cop, f.deuda.usd) || (f.deuda.registros ? 'un valor sin registrar' : ''), activo = s.pantallas > 0 && s.diasVence != null && s.diasVence > 0;
    if (!s.pantallas) return { texto: `${nombre} no tiene servicio activo${debe ? ` y debe ${debe}` : ''}.` };
    return { texto: activo && !debe ? `Sí, ${nombre} está al día: ${vence(s.diasVence)} y no debe nada.` : `No está al día. ${nombre}: ${vence(s.diasVence)}${debe ? ` y debe ${debe}` : ''}.` };
  },
  lugar: (f, nombre) => { const l = [f.cliente.ciudad, f.cliente.pais].filter(Boolean).join(', '); return { texto: l ? `${nombre} es de ${l}.` : `${nombre} no tiene ciudad ni país registrados.` }; },
  renovaciones: (f, nombre) => {
    const l = f.pagos.filter(p => /^renov/i.test(p.tipoPago || ''));
    return { texto: l.length ? `${nombre} ha renovado ${n(l.length, 'vez', 'veces')}. La última fue el ${l[0].fecha || 'sin fecha'}.` : `${nombre} no tiene renovaciones registradas.` };
  },
  vence: (f, nombre, s) => ({
    texto: s.pantallas ? `${nombre}: ${n(s.pantallas, 'pantalla', 'pantallas')}, ${vence(s.diasVence)}${s.proximoVence ? ` (${s.proximoVence})` : ''}.` : `${nombre} no tiene servicio activo.`,
    filas: f.pantallas.length > 1 ? f.pantallas.map(p => ({ titulo: p.nickname || p.idPantalla, detalle: fin(p) || 'sin fecha' })) : undefined,
  }),
  deuda: (f, nombre) => {
    const debe = deuda(f.deuda.cop, f.deuda.usd);
    const desde = f.pantallas.filter(p => p.debe && p.debeDesde).map(p => p.debeDesde).sort()[0], cuando = f.deuda.registros ? (desde ? ` Desde el ${desde}.` : ' No está registrado desde cuándo.') : '';
    return { texto: debe ? `${nombre} debe ${debe}.${cuando}` : f.deuda.registros ? `${nombre} tiene una deuda marcada, pero sin el valor registrado.` : `${nombre} no debe nada.` };
  },
  pago: (f, nombre, s) => {
    // Ni cortesías en $0 ni pagos con fecha futura: no son el último pago
    const pagos = f.pagos.filter(x => esPago(x) && Number(x.precioVenta) > 0 && (!x.fecha || String(x.fecha).slice(0, 10) <= f.hoy)), p = pagos[0];
    if (!p) return { texto: `${nombre} no tiene pagos registrados.` };
    return { texto: `El último pago de ${nombre} fue de ${cop(p.precioVenta)} el ${p.fecha}${s.diasSinPagar == null ? '' : `, ${hace(s.diasSinPagar)}`}.`, filas: pagos.slice(0, 4).map(x => ({ titulo: x.fecha || 'Sin fecha', detalle: [cop(x.precioVenta), plan(x.tipoPlan), x.medioPago].filter(Boolean).join(' · ') })) };
  },
  plan: (f, nombre, s) => (f.pantallas.length
    ? { texto: `${nombre} tiene ${n(s.pantallas, 'pantalla', 'pantallas')}.`, filas: f.pantallas.map(p => ({ titulo: p.nickname || p.idPantalla, detalle: `${plan(planDePantalla(p))} · hasta ${fin(p) || 'sin fecha'}` })) }
    : { texto: `${nombre} no tiene servicio activo.` }),
  medio: (f, nombre) => {
    const l = f.pagos.filter(x => Number(x.precioVenta) > 0 && String(x.medioPago || '').trim()), m = new Map();
    for (const x of l) { const k = medioNormal(x.medioPago), c = m.get(k.toLowerCase()) || { k, n: 0 }; c.n += 1; m.set(k.toLowerCase(), c); }
    const g = [...m.values()].sort((a, b) => b.n - a.n);
    return { texto: g.length ? `${nombre} paga ${g.length > 1 ? 'casi siempre ' : ''}por ${g[0].k}. La última vez fue por ${medioNormal(l[0].medioPago)}, el ${l[0].fecha}.` : `${nombre} no tiene medio de pago registrado.`, filas: g.length > 1 ? g.map(x => ({ titulo: x.k, detalle: n(x.n, 'pago', 'pagos') })) : undefined };
  },
  baja: (f, nombre) => {
    const l = f.bajas.filter(b => categoriaMotivo(b.motivo).clave !== 'cambio_cuenta'), b = l[0], hoy = f.pantallas.length ? ' Hoy tiene servicio activo.' : '';
    if (!b) return { texto: `${nombre} no tiene bajas registradas.${hoy || ' Tampoco tiene servicio activo.'}` };
    return {
      texto: `${nombre} se fue ${b.fechaBaja ? `el ${String(b.fechaBaja).slice(0, 10)}` : 'en una fecha sin registrar'}. ${b.motivo ? `Motivo: ${String(b.motivo).trim()}.` : 'No quedó escrito el motivo.'}${b.observaciones ? ` ${String(b.observaciones).trim()}` : ''}${hoy}`,
      filas: l.length > 1 ? l.slice(0, 5).map(x => ({ titulo: String(x.fechaBaja || 'Sin fecha').slice(0, 10), detalle: x.motivo || 'sin motivo' })) : undefined,
    };
  },
  id: (f, nombre) => ({ texto: `El ID de ${nombre} es ${f.cliente.customerId}.` }),
  inicio: (f, nombre) => {
    if (!f.pantallas.length) return { texto: `${nombre} no tiene servicio activo.` };
    const con = f.pantallas.filter(p => p.inicioReal);
    if (!con.length) return { texto: `${nombre} no tiene registrada la fecha de inicio de su plan actual.` };
    return { texto: `${con.length === 1 ? `El plan actual de ${nombre} empezó el ${con[0].inicioReal}` : `Los planes actuales de ${nombre} empezaron en estas fechas`}.`, filas: con.map(p => ({ titulo: p.nickname || p.idPantalla, detalle: `del ${p.inicioReal} al ${fin(p) || 'sin fecha'}` })) };
  },
  telefono: (f, nombre) => ({ texto: f.cliente.telefono ? `El teléfono de ${nombre} es ${f.cliente.telefono}.` : `${nombre} no tiene teléfono registrado.` }),
  fallas: (f, nombre) => {
    const abiertas = f.fallas.filter(x => !x.solucionada).length;
    return {
      texto: f.fallas.length ? `${nombre} ha tenido ${n(f.fallas.length, 'falla', 'fallas')}. ${abiertas ? `${n(abiertas, 'sigue abierta', 'siguen abiertas')}.` : 'Todas están solucionadas.'}` : `${nombre} no tiene fallas registradas.`,
      filas: f.fallas.slice(0, 4).map(x => ({ titulo: x.tipo, detalle: `${x.fecha} · ${x.solucionada ? 'solucionada' : 'abierta'}` })),
    };
  },
  equipos: (f, nombre) => ({
    texto: f.equipos.length ? `${nombre} te ha comprado ${n(f.equipos.length, 'equipo', 'equipos')}.` : `${nombre} no te ha comprado equipos.`,
    filas: f.equipos.slice(0, 5).map(e => ({ titulo: e.equipo || 'Equipo', detalle: `${e.fecha} · ${computeGarantia(e.fecha) === 'SI' ? 'en garantía' : 'garantía vencida'}` })),
  }),
  antiguedad: (f, nombre, s) => ({ texto: f.cliente.desde ? `${nombre} es cliente desde el ${f.cliente.desde} y ha pagado ${cop(s.totalPagado)} en licencias, en ${n(s.pagos, 'pago', 'pagos')}.` : `${nombre} no tiene pagos registrados.` }),
};

function general(f, nombre, s) {
  const debe = deuda(f.deuda.cop, f.deuda.usd);
  return {
    texto: `${nombre}: ${s.pantallas ? `${n(s.pantallas, 'pantalla', 'pantallas')}, ${vence(s.diasVence)}` : 'sin servicio activo'}.`,
    filas: [
      { titulo: 'Deuda', detalle: debe || (f.deuda.registros ? 'sin monto registrado' : 'ninguna') },
      { titulo: 'Último pago', detalle: s.ultimoPago ? `${s.ultimoPago}, ${hace(s.diasSinPagar)}` : 'sin pagos registrados' },
      { titulo: 'Total pagado', detalle: cop(s.totalPagado) },
      ...(f.equipos.length ? [{ titulo: 'Equipos en garantía', detalle: `${f.equipos.filter(e => computeGarantia(e.fecha) === 'SI').length} de ${f.equipos.length}` }] : []),
      { titulo: 'Fallas abiertas', detalle: String(f.fallas.filter(x => !x.solucionada).length) },
    ],
  };
}

const SIGUIENTES = [['vence', '¿Cuándo vence?'], ['deuda', '¿Cuánto debe?'], ['pago', '¿Cuál fue su último pago?'], ['plan', '¿Qué plan tiene?'], ['fallas', '¿Ha tenido fallas?']];

// "¿cuánto me ha pagado este año?": solo los pagos de esas fechas
function pagosEn(f, nombre, p) {
  const l = f.pagos.filter(x => esPago(x) && enPeriodo(p, x.fecha)), en = p.tipo === 'dias' ? p.nombre : `en ${p.nombre}`;
  return {
    texto: l.length ? `${nombre} pagó ${cop(l.reduce((s, x) => s + (Number(x.precioVenta) || 0), 0))} en licencias ${en}, en ${n(l.length, 'pago', 'pagos')}.` : `${nombre} no tiene pagos de licencias registrados ${en}.`,
    filas: l.slice(0, 5).map(x => ({ titulo: x.fecha, detalle: [cop(x.precioVenta), plan(x.tipoPlan), x.medioPago].filter(Boolean).join(' · ') })),
  };
}

async function respuestaCliente(id, aspecto, texto = '') {
  const f = await fichaCliente(id);
  if (!f) return { texto: 'Ese cliente ya no aparece en el sistema.' };
  const nombre = [f.cliente.nombre, f.cliente.apellido].filter(Boolean).join(' ') || f.pantallas[0]?.nickname || `El cliente ${id}`;
  // Sin fecha propia vale la de su cuenta padre, como en el Planificador
  const servicio = { ...f.servicio }, fechas = f.pantallas.map(fin).filter(Boolean).map(x => String(x).slice(0, 10)).sort();
  if (servicio.diasVence == null && fechas.length) Object.assign(servicio, { proximoVence: fechas[0], diasVence: calcDias(fechas[0]) });
  const p = periodoDe(texto);
  return {
    ...(p.dicho && ['pago', 'antiguedad'].includes(aspecto) ? pagosEn(f, nombre, p) : (RESPUESTAS[aspecto] || general)(f, nombre, servicio)),
    enlaces: [{ texto: 'Abrir ficha completa', a: ruta(id) }],
    sugerencias: SIGUIENTES.filter(([a]) => a !== aspecto).slice(0, 3).map(([, p]) => p),
    clienteId: id,
  };
}

module.exports = { respuestaCliente };
