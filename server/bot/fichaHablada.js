// Responde justo lo que se preguntó de un cliente, con los datos de su ficha.
const { fichaCliente } = require('../services/fichaCliente');
const { computeGarantia } = require('../utils/garantia');
const { cop, deuda, dias, vence, ruta } = require('./texto');

const n = (k, uno, varios) => `${k} ${k === 1 ? uno : varios}`;
const plan = (p) => String(p || '').trim() || 'plan sin registrar';
const fin = (p) => p.duracionReal || p.finalizacion;

const RESPUESTAS = {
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
    return { texto: `El último pago de ${nombre} fue de ${cop(p.precioVenta)} el ${p.fecha}${s.diasSinPagar == null ? '' : `, hace ${dias(s.diasSinPagar)}`}.`, filas: f.pagos.slice(0, 4).map(x => ({ titulo: x.fecha || 'Sin fecha', detalle: [cop(x.precioVenta), plan(x.tipoPlan), x.medioPago].filter(Boolean).join(' · ') })) };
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
      { titulo: 'Último pago', detalle: s.ultimoPago ? `${s.ultimoPago}, hace ${dias(s.diasSinPagar)}` : 'sin pagos registrados' },
      { titulo: 'Total pagado', detalle: cop(s.totalPagado) },
      ...(f.equipos.length ? [{ titulo: 'Equipos en garantía', detalle: `${f.equipos.filter(e => computeGarantia(e.fecha) === 'SI').length} de ${f.equipos.length}` }] : []),
      { titulo: 'Fallas abiertas', detalle: String(f.fallas.filter(x => !x.solucionada).length) },
    ],
  };
}

const SIGUIENTES = [['vence', '¿Cuándo vence?'], ['deuda', '¿Cuánto debe?'], ['pago', '¿Cuál fue su último pago?'], ['plan', '¿Qué plan tiene?'], ['fallas', '¿Ha tenido fallas?']];

async function respuestaCliente(id, aspecto) {
  const f = await fichaCliente(id);
  if (!f) return { texto: 'Ese cliente ya no aparece en el sistema.' };
  const nombre = [f.cliente.nombre, f.cliente.apellido].filter(Boolean).join(' ') || f.pantallas[0]?.nickname || `El cliente ${id}`;
  return {
    ...(RESPUESTAS[aspecto] || general)(f, nombre, f.servicio),
    enlaces: [{ texto: 'Abrir ficha completa', a: ruta(id) }],
    sugerencias: SIGUIENTES.filter(([a]) => a !== aspecto).slice(0, 3).map(([, p]) => p),
    clienteId: id,
  };
}

module.exports = { respuestaCliente };
