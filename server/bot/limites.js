// Qué NO hace el asistente. Estas reglas van antes que el motor y no dependen
// de él. Además, ninguna consulta (consultas.js) lee usuarios ni contraseñas:
// aunque alguien logre saltarse el texto, no hay de dónde sacarlas.
const { plano } = require('./texto');

const MAX_TEXTO = 300;
const POR_MINUTO = 20;
const ACCIONES_POR_MINUTO = 6;

const BLOQUEOS = [
  {
    es: (t) => /\b(contrasenas?|passwords?|credencial(es)?)\b/.test(t)
      || (/\bclaves?\b/.test(t) && /\b(dame|dime|cual|ver|muestra\w*|pasa\w*|envia\w*|necesito|clave de|clave del)\b/.test(t)),
    texto: 'No muestro usuarios ni contraseñas. Consúltalas en el Planificador o en Cuentas Padre: ahí queda registro de quién las vio.',
    enlaces: [{ texto: 'Abrir Cuentas Padre', a: '/admin/cuentas-padre' }],
  },
  {
    es: (t) => /\b(borra|borrar|borres|elimina|eliminar|elimines|dar de baja|da de baja|dale de baja|suspende|suspender)\b/.test(t),
    texto: 'No borro registros ni doy de baja clientes. Hazlo en su página, donde ves todo lo que cambia antes de guardar.',
    enlaces: [{ texto: 'Abrir Planificador', a: '/admin/planificador' }, { texto: 'Abrir Bajas', a: '/admin/bajas' }],
  },
  {
    es: (t) => /\b(renueva|renuevale|renovar a|registra\w* (un |el |la |una )?(pago|venta|renovacion|gasto|meta)|anota\w* (un |el |la |una )?(pago|venta|renovacion|gasto))\b|\b(registra|anota)\w*\b.*\bpag(o|os|ue|aron|ado)\b/.test(t),
    texto: 'No muevo dinero: los pagos y las renovaciones se registran en su página para que revises el valor y la fecha.',
    enlaces: [{ texto: 'Renovar en el Planificador', a: '/admin/planificador' }, { texto: 'Abrir Pagos', a: '/admin/payments' }],
  },
  {
    es: (t) => /^(por favor )?(cambia|cambiale|edita|modifica|actualiza|corrige)\b/.test(t),
    texto: 'No edito datos de clientes, planes ni precios. Ábrelos en su página para cambiarlos.',
    enlaces: [{ texto: 'Abrir Clientes', a: '/admin/clients' }, { texto: 'Abrir Planes', a: '/admin/plans' }],
  },
  {
    es: (t) => /^(por favor )?(envia|enviale|manda|mandale|escribe|escribele)\b/.test(t),
    texto: 'No envío mensajes a clientes. En Tareas de hoy tienes el mensaje listo para mandarlo tú por WhatsApp.',
    enlaces: [{ texto: 'Abrir Dashboard', a: '/admin' }],
  },
];

const bloqueo = (texto) => { const t = plano(texto); return BLOQUEOS.find(b => b.es(t)) || null; };

// Interruptores en las variables de entorno: apagarlo todo o dejarlo solo de consulta
const apagado = (v) => /^(no|0|false|off)$/i.test(String(v || '').trim());
const activo = () => !apagado(process.env.ASISTENTE_ACTIVO);
const permiteAcciones = () => !apagado(process.env.ASISTENTE_ACCIONES);
const aprende = () => !apagado(process.env.ASISTENTE_APRENDER);

module.exports = { MAX_TEXTO, POR_MINUTO, ACCIONES_POR_MINUTO, bloqueo, activo, permiteAcciones, aprende };
