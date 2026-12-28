// Responde justo lo que se preguntó de un cliente, con los datos de su ficha.
const { fichaCliente } = require('../services/fichaCliente');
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
    return { texto: debe ? `${nombre} debe ${debe}.` : f.deuda.registros ? `${nombre} tiene una deuda marcada, pero sin el valor registrado.` : `${nombre} no debe nada.` };
  },
  pago: (f, nombre, s) => {
    const p = f.pagos[0];
    if (!p) return { texto: `${nombre} no tiene pagos registrados.` };
    return { texto: `El último pago de ${nombre} fue de ${cop(p.precioVenta)} el ${p.fecha}${s.diasSinPagar == null ? '' : `, ${hace(s.diasSinPagar)}`}.`, filas: f.pagos.slice(0, 4).map(x => ({ titulo: x.fecha || 'Sin fecha', detalle: [cop(x.precioVenta), plan(x.tipoPlan), x.medioPago].filter(Boolean).join(' · ') })) };
  },
  plan: (f, nombre, s) => (f.pantallas.length
    ? { texto: `${nombre} tiene ${n(s.pantallas, 'pantalla', 'pantallas')}.`, filas: f.pantallas.map(p => ({ titulo: p.nickname || p.idPantalla, detalle: `${plan(p.tipoPlan)} · hasta ${fin(p) || 'sin fecha'}` })) }
    : { texto: `${nombre} no tiene servicio activo.` }),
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
  const l = f.pagos.filter(x => enPeriodo(p, x.fecha)), en = p.tipo === 'dias' ? p.nombre : `en ${p.nombre}`;
  return {
    texto: l.length ? `${nombre} pagó ${cop(l.reduce((s, x) => s + (Number(x.precioVenta) || 0), 0))} en licencias ${en}, en ${n(l.length, 'pago', 'pagos')}.` : `${nombre} no tiene pagos de licencias registrados ${en}.`,
    filas: l.slice(0, 5).map(x => ({ titulo: x.fecha, detalle: [cop(x.precioVenta), plan(x.tipoPlan), x.medioPago].filter(Boolean).join(' · ') })),
  };
}

async function respuestaCliente(id, aspecto, texto = '') {
  const f = await fichaCliente(id);
  if (!f) return { texto: 'Ese cliente ya no aparece en el sistema.' };
  const nombre = [f.cliente.nombre, f.cliente.apellido].filter(Boolean).join(' ') || f.pantallas[0]?.nickname || `El cliente ${id}`;
  const p = periodoDe(texto);
  return {
    ...(p.dicho && ['pago', 'antiguedad'].includes(aspecto) ? pagosEn(f, nombre, p) : (RESPUESTAS[aspecto] || general)(f, nombre, f.servicio)),
    enlaces: [{ texto: 'Abrir ficha completa', a: ruta(id) }],
    sugerencias: SIGUIENTES.filter(([a]) => a !== aspecto).slice(0, 3).map(([, p]) => p),
    clienteId: id,
  };
}

module.exports = { respuestaCliente };
