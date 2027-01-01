// Qué NO hace el asistente. Estas reglas van antes que el motor y no dependen
// de él. Ninguna consulta (consultas.js) lee usuarios ni contraseñas: si se piden,
// accesos.js solo dice de qué cuenta, y el navegador las trae aparte.
const { plano } = require('./texto');

const MAX_TEXTO = 600; // cabe un mensaje pegado de WhatsApp
const POR_MINUTO = 20;
const ACCIONES_POR_MINUTO = 6;

// "el usuario de M1", "con qué correo entra la cuenta 5", "los accesos de M2".
// "¿cuántos usuarios...?" son clientes, y "el usuario no sirve" es una falla.
const pideAcceso = (t) => /\b(usuario|correo|login|accesos?|pass|pin|claves?)\b.*\b(cuentas?|[a-z]{1,3}-?\d{1,4}(-\d+)?)\b|\b(cuentas?|[a-z]{1,3}-?\d{1,4})\b.*\b(usuario|correo|login|pass|pin)\b/.test(t)
  && !/\b(quien|quienes|cuant[oa]s|registra\w*|reporta\w*|fallas?|mal|incorrect\w*|invalid\w*|no (le |les |me |la |lo )?\w+)\b/.test(t);

const BLOQUEOS = [
  {
    es: (t) => pideAcceso(t) || /\b(contrasenas?|passwords?|credencial(es)?)\b/.test(t)
      || (/\bclaves?\b/.test(t) && /\b(dame|dime|cual|ver|muestra\w*|pasa\w*|envia\w*|necesito|clave de|clave del)\b/.test(t)),
    texto: 'No muestro usuarios ni contraseñas. Consúltalas en el Planificador o en Cuentas Padre: ahí queda registro de quién las vio.',
    enlaces: [{ texto: 'Abrir Cuentas Padre', a: '/admin/cuentas-padre' }],
  },
  {
    es: (t) => /\b(borra|borrar|borres|elimina|eliminar|elimines|dar de baja|da de baja|dale de baja|suspende|suspender)\b/.test(t)
      || /^(por favor )?(borr|elimin|quit|cancel|suspend)(a|e|ar)(me|le|les)?(lo|la|los|las)?\b/.test(t),
    texto: 'No borro registros ni doy de baja clientes. Hazlo en su página, donde ves todo lo que cambia antes de guardar.',
    enlaces: [{ texto: 'Abrir Planificador', a: '/admin/planificador' }, { texto: 'Abrir Bajas', a: '/admin/bajas' }],
  },
  {
    // "¿qué porcentaje renueva?" pregunta por una cifra
    es: (t) => !/\b(porcentaje|tasa|promedio)\b.*\brenueva\b/.test(t) && /\b(renueva|renuevale|renovar a|registra\w* (un |el |la |una )?(pago|venta|renovacion|gasto|meta)|anota\w* (un |el |la |una )?(pago|venta|renovacion|gasto))\b|\b(registra|registrar|registrale|registrame|registres|anota|anotar|anotale|anotame|anotes)\b.*\bpag(o|os|ue|aron|ado)\b|\bno (le |les )?cobres\b|\bpag(o|ado)\b.*\bmarcal[oa]\b|\bmarcal[oa]\b.*\bpag(o|ado|ada)\b/.test(t),
    texto: 'No muevo dinero: los pagos y las renovaciones se registran en su página para que revises el valor y la fecha.',
    enlaces: [{ texto: 'Renovar en el Planificador', a: '/admin/planificador' }, { texto: 'Abrir Pagos', a: '/admin/payments' }],
  },
  {
    es: (t) => /^(por favor )?(cambia|cambiale|edita|modifica|actualiza|corrige)\b/.test(t) || (/^(por favor )?(pasa|sube|baja|pon|agrega|asigna|aumenta|mueve|cambia)(le|les|lo|la)\b/.test(t) && !/\bmensajes?\b/.test(t)),
    texto: 'No edito datos de clientes, planes ni precios. Ábrelos en su página para cambiarlos.',
    enlaces: [{ texto: 'Abrir Clientes', a: '/admin/clients' }, { texto: 'Abrir Planes', a: '/admin/plans' }],
  },
  {
    es: (t) => /^(por favor )?(envia|enviale|manda|mandale|escribe|escribele)\b/.test(t),
    texto: 'No envío mensajes a clientes. Pídeme "redacta el mensaje para Ana" o "envíale la solución a Ana" y lo mandas tú por WhatsApp.',
    enlaces: [{ texto: 'Abrir Dashboard', a: '/admin' }],
  },
];

// "¿cómo borro un cliente?" pide los pasos, no que lo haga. Los pasos no muestran
// claves, pero solo se explican para cambiarlas o avisar, nunca para verlas.
const pideAyuda = (t) => /^[¿ ]*(y )?(como|donde|que pasos|pasos para)\b/.test(t);
const cambiaClave = (t) => pideAyuda(t) && /\b(cambi|edit|actualiz|avis)\w*/.test(t) && !/\b(ver|veo|saber|cual|dame|dime|muestra\w*)\b/.test(t);
// "escribe un mensaje para Ana" se redacta aquí; enviarlo, no
const redacta = (t) => /\bmensajes?\b/.test(t) && !/\b(envi|mand)\w*/.test(t);
// Lo que se hizo para arreglar una falla ("Se cambió la clave de la cuenta") no pide nada
const sinSolucion = (t) => t.replace(/^(registra falla .*?\bsolucionada\b).*$/, '$1');
// "la contraseña no le funciona" es una falla y "¿quién vio las claves?", un registro
const hablaDeClaves = (t) => /\b(no (le |les |me |la |lo )?(sirve\w*|funciona\w*|entra\w*|acepta\w*|abre\w*|recibe\w*|reconoce\w*|coge)|incorrect\w*|invalid\w*|equivocad\w*|errad\w*|esta mal|registra\w*|reporta\w*)\b|\bquien(es)? (la |las |lo |los )?(vio|vieron|ha visto|han visto|miro|consulto|reviso|copio|exporto)\b/.test(t);
// "mándale la clave a Ana", "qué usuario tiene Ana", "los datos de acceso de Ana"
const deAlguien = (t) => /\b(manda|envia|reenvia|pasa|comparte|da|trae)(le|les|me|melas?|selas?)?\b.*\b(claves?|usuario|accesos)\b|\bque (usuario|clave) tiene\b|\b(usuario|login|accesos|datos de (acceso|ingreso|entrada)) (de|del|para)\b/.test(t) && !/\bquien(es)?\b/.test(t);
const pideClave = (texto) => { const t = sinSolucion(plano(texto)); return (BLOQUEOS[0].es(t) || deAlguien(t)) && !cambiaClave(t) && !hablaDeClaves(t); };
// Borrar, mover dinero o editar, aunque nombre una clave
const ordenAjena = (texto) => { const t = plano(texto); return !pideAyuda(t) && BLOQUEOS.slice(1, -1).some(x => x.es(t)); };
const bloqueo = (texto) => {
  const t = sinSolucion(plano(texto)), b = BLOQUEOS.find(x => x.es(t) && !(x === BLOQUEOS[0] && hablaDeClaves(t)));
  if (!b || (b === BLOQUEOS[0] ? cambiaClave(t) : pideAyuda(t) || (b === BLOQUEOS.at(-1) && redacta(t)))) return null;
  return b;
};

// Interruptores en las variables de entorno: apagarlo todo o dejarlo solo de consulta
const apagado = (v) => /^(no|0|false|off)$/i.test(String(v || '').trim());
const activo = () => !apagado(process.env.ASISTENTE_ACTIVO);
const permiteAcciones = () => !apagado(process.env.ASISTENTE_ACCIONES);
const permiteClaves = () => !apagado(process.env.ASISTENTE_CLAVES);
const aprende = () => !apagado(process.env.ASISTENTE_APRENDER);

module.exports = { MAX_TEXTO, POR_MINUTO, ACCIONES_POR_MINUTO, bloqueo, pideClave, ordenAjena, permiteClaves, activo, permiteAcciones, aprende };
