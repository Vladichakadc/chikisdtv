// "Envíale la solución a Abel", "avísales a los de la cuenta M1 que ya quedó":
// prepara el mensaje de una falla registrada. No lo envía: da de quién es y qué
// falla, y el navegador arma el texto con las plantillas de Fallas y Soporte
// (EnvioFalla.jsx). La persona lo revisa y toca enviar en WhatsApp.
const { FallaCuenta, AvisoFalla, CuentaPadre, Planificador } = require('../models');
const { datosAvisoFallas } = require('../services/avisoFallas');
const { nombreCompleto, pantallasEnUso } = require('../services/fallasCuenta');
const { daysFromNow } = require('../utils/dateUtils');
const { buscarClientes, nClientes } = require('./clientes');
const { enPeriodo, nombreDe, palabras, periodoDe, porCodigo } = require('./entidades');
const { reconocer } = require('./sintomas');
const { soporte } = require('./soporte');
const { plano, recortar, ruta } = require('./texto');

const txt = (v) => String(v ?? '').trim();
const ENLACES = [{ texto: 'Abrir Fallas y Soporte', a: '/admin/fallas' }];
const DIAS_ARREGLADA = 30;

const VERBO = /\b(envia(r|le|les|rle|rles)?|reenvia(r|le|les|rle|rles)?|manda(r|le|les|rle|rles)?|pasa(le|les|rle|rles)|comparte(le|les)?|compartir(le|les)?|avisa(r|le|les|rle|rles)?|notifica(r|le|les|rle|rles)?|informa(r|le|les|rle|rles)?|cuenta(le|les)|contar(le|les)|escribe(le|les)?|escribir(le|les)?|dile|diles|decir(le|les)|responde(le|les)?|prepara(r|le|les)?|redacta(r|le|les)?)\b/;
const YA_QUEDO = /\bya (le |les |se )?(quedo|quedaron|funciona\w*|sirve\w*|esta\w* (list|arregl|solucion|funcion)\w*|arregl\w*|solucion\w*|volvio)\b|\b(arreglad|solucionad|resuelt)[oa]s?\b/;
const PASOS = /\bsoluci\w*|\bpasos?\b|\binstrucciones\b|\bcomo (arreglar|solucionar)\w*/;
const REPORTE = /\breportes?\b|\bfallas?\b|\bproblemas?\b|\bdanos?\b/;
const DE_OTRA_COSA = /\b(ventas?|ingresos?|pagos?|cobr\w*|deud\w*|debe\w*|renov\w*|bajas?|gastos?|recargas?|ofertas?|claves?|contrasenas?|usuario|vence\w*)\b/;
const PREGUNTA = /^(y )?(a )?(quien|quienes|cuant|cuando|como|donde|que|cual|por que)\b/;

const CONFIRMA = /\bpregunta(r|le|les|rle|rles)\b.*\b(si|como)\b.*\b(ya|quedo|funciona\w*|sirve\w*|soluciono|solucionaron|arreglo|sigue|conect\w*|servicio|falla)\b|\bconfirma(r|le|les|rle|rles)?\b.*\b(quedo|funciona\w*|falla|solucion\w*|arregl\w*)\b/;

// 'arreglada' | 'confirmar' | 'pasos' | 'recibido' | null: no pide avisar de una falla
function pideAviso(texto) {
  const t = plano(texto).replace(/[¿?¡!.,;:]+/g, ' ').replace(/ +/g, ' ').trim();
  // "me pueden mandar los pasos" lo escribe un cliente, no quien atiende
  if (!PREGUNTA.test(t) && CONFIRMA.test(t) && !DE_OTRA_COSA.test(t)) return 'confirmar';
  if (PREGUNTA.test(t) || !VERBO.test(t) || /\bme (puede|podria|envia|manda)\w*/.test(t) || DE_OTRA_COSA.test(t)) return null;
  return YA_QUEDO.test(t) ? 'arreglada' : PASOS.test(t) ? 'pasos' : REPORTE.test(t) ? 'recibido' : null;
}

const VOCABULARIO = new Set('pregunta preguntar preguntale preguntales confirma confirmar confirmale confirmales quedo sigue conectar conectamos conectemos todos todas afectados afectado afectadas general recibimos recibido servicio whatsapp wasap paso pasos solucion soluciones solucionar solucionado solucionada arreglar arreglado arreglada arreglo quedo quedaron listo lista reporte reportes instrucciones resuelto resuelta sirve volvio funciona funcionando resolver mensaje chat favor porfa'.split(' '));
const sobra = (w) => VOCABULARIO.has(w) || VERBO.test(w);

// Si dijo un nombre que no está, nunca se usa el cliente del que se venía hablando
async function aQuien(texto, previoId) {
  const ws = palabras(texto), [pantalla] = porCodigo(ws, await pantallasEnUso(), p => p.idPantalla);
  if (pantalla?.customerId) return { id: txt(pantalla.customerId) };
  const [cuenta] = porCodigo(ws.filter(w => /[a-z]\d|\d[a-z]/.test(w)), await CuentaPadre.findAll({ attributes: ['cuentaId'], raw: true }), c => c.cuentaId);
  if (cuenta) return { cuenta: cuenta.cuentaId };
  const { tipo } = reconocer(texto), delTipo = new Set([...palabras(plano(tipo || '')), ...(plano(texto).match(/\berror\D{0,12}(\d{3})\b/)?.slice(1) || [])]);
  const dichas = nombreDe(texto).filter(w => !sobra(w) && !delTipo.has(w));
  if (!dichas.length) return /\b(clientes|todos|todas|afectad[oa]s|cuenta)\b/.test(plano(texto)) ? { todos: true } : { id: previoId };
  let l = await buscarClientes(dichas, { completas: true });
  if (!l.length && dichas.length > 1) {
    const propios = new Set((await buscarClientes(null)).flatMap(c => palabras(c.nombre))), suyas = dichas.filter(w => propios.has(w));
    if (suyas.length) l = await buscarClientes(suyas, { completas: true });
  }
  if (!l.length) return { nadie: dichas.join(' ') };
  return l.length > 1 ? { varios: l } : { id: txt(l[0].customerId), nombre: l[0].nombre };
}

const PEDIR = { confirmar: (x) => `Pregúntale a ${x} si ya quedó`, pasos: (x) => `Envíale la solución a ${x}`, recibido: (x) => `Envíale el reporte de la falla a ${x}`, arreglada: (x) => `Avísale a ${x} que ya quedó` };

// La abierta más nueva; para contar que ya quedó, primero la recién arreglada
function elegir(fallas, etapa, tipo) {
  const l = fallas.filter(f => !tipo || f.tipo === tipo), abiertas = l.filter(f => !f.solucionada), cerradas = l.filter(f => f.solucionada && f.solucionada >= daysFromNow(-DIAS_ARREGLADA)).sort((a, b) => (a.solucionada < b.solucionada ? 1 : -1));
  return etapa === 'arreglada' ? cerradas[0] || abiertas[0] : abiertas[0];
}

async function avisoFalla(texto, { previoId } = {}) {
  const pedido = pideAviso(texto) || 'recibido', { tipo } = reconocer(texto), q = await aQuien(texto, previoId), pedir = PEDIR[pedido];
  if (q.nadie) return { texto: `No encontré un cliente con "${q.nadie}". Revisa cómo está escrito.`, enlaces: ENLACES };
  if (q.varios) return { texto: `Hay ${q.varios.length} clientes que coinciden. ¿A cuál le escribo?`, sugerencias: q.varios.slice(0, 5).map(c => pedir([c.nombre || c.nicknames?.[0], c.customerId].filter(Boolean).join(' '))) };
  const todas = await FallaCuenta.findAll({ order: [['fecha', 'DESC'], ['id', 'DESC']], raw: true });

  if (!q.id) {
    const generales = todas.filter(f => !f.idPantalla && (!q.cuenta || f.cuentaId === q.cuenta)), deLaCuenta = (id) => pedido === 'confirmar' ? `Pregúntales a los clientes de la cuenta ${id} si ya quedó` : `Avísales a los clientes de la cuenta ${id} ${pedido === 'arreglada' ? 'que ya quedó' : 'de la falla'}`;
    const utiles = [...new Map(generales.map(f => [f.cuentaId, null])).keys()].map(id => elegir(generales.filter(f => f.cuentaId === id), pedido, tipo)).filter(Boolean);
    if (!q.cuenta && !q.todos) {
      const l = todas.filter(f => !f.solucionada && f.customerId).slice(0, 5);
      return { texto: '¿A quién le escribo? Dime el nombre del cliente o la cuenta.', sugerencias: l.map(f => pedir(`${f.cliente || ''} ${f.customerId}`.trim())), enlaces: ENLACES };
    }
    if (!utiles.length) return { texto: `No hay fallas generales ${pedido === 'arreglada' ? 'abiertas ni recién arregladas' : 'abiertas'}${q.cuenta ? ` en la cuenta ${q.cuenta}` : ''}. Si toda la cuenta falló, regístrala primero en Fallas y Soporte.`, enlaces: ENLACES };
    if (utiles.length > 1) return { texto: `Hay ${utiles.length} cuentas con falla general. ¿A los clientes de cuál les aviso?`, sugerencias: utiles.slice(0, 5).map(f => deLaCuenta(f.cuentaId)), enlaces: ENLACES };
    return armar(utiles[0], pedido);
  }

  const suyas = (await pantallasEnUso({ customerId: q.id })), cuentas = new Set(suyas.map(p => p.cuentaId));
  const deEl = todas.filter(f => txt(f.customerId) === q.id || (!f.idPantalla && !f.customerId && cuentas.has(f.cuentaId) && (!f.clientes || JSON.parse(f.clientes).map(String).includes(q.id))));
  // Su propio reporte pesa más que la falla general de la cuenta
  const falla = elegir(deEl.filter(f => f.customerId), pedido, tipo) || elegir(deEl.filter(f => !f.customerId), pedido, tipo);
  const nombre = q.nombre || nombreCompleto(suyas[0] || {}) || `El cliente ${q.id}`;
  if (falla) return armar(falla, pedido, { id: q.id, nombre, otras: deEl.filter(f => !f.solucionada && f.id !== falla.id && f.tipo !== falla.tipo).length });
  // Sin registrar, los pasos igual se pueden enviar: los da el soporte de nivel 1
  const r = await soporte(texto, { clienteId: q.id });
  if (tipo && !['arreglada', 'confirmar'].includes(pedido)) return { ...r, texto: `${nombre} no tiene esta falla registrada. Puedes enviarle los pasos desde aquí. ${r.texto}` };
  return { texto: `${nombre} no tiene fallas ${pedido === 'arreglada' ? 'abiertas ni recién arregladas' : 'abiertas'}${tipo ? ` de "${tipo}"` : ''}.${tipo ? '' : ' ¿Qué le pasa?'}`, sugerencias: tipo ? undefined : r.sugerencias, enlaces: ENLACES, clienteId: q.id };
}

async function armar(falla, pedido, cliente) {
  const datos = await datosAvisoFallas([falla.id]);
  const clientes = datos.clientes.filter(c => !cliente || c.customerId === cliente.id);
  const que = `"${falla.tipo}", del ${falla.fecha}`, abierta = !falla.solucionada, extra = { enlaces: cliente ? [...ENLACES, { texto: 'Abrir ficha completa', a: ruta(cliente.id) }] : ENLACES, clienteId: cliente?.id };
  if (!clientes.length) return { texto: `La falla ${que} no tiene clientes con servicio para avisar${cliente ? `: ${cliente.nombre} ya no tiene pantallas en esa cuenta` : ''}.`, ...extra };
  // Si falló toda la cuenta no depende de su equipo
  const sinPasos = pedido === 'pasos' && !clientes.some(c => c.reporto);
  const mensaje = sinPasos ? 'recibido' : pedido, sinTelefono = clientes.filter(c => !c.telefono).length;
  const notas = [
    sinPasos && 'Es una falla de toda la cuenta: no depende de su equipo, así que no hay pasos para enviar. Le cuento que ya la revisamos.',
    mensaje === 'arreglada' && abierta && 'Ojo: en la aplicación sigue abierta. Si de verdad ya quedó, ciérrala también en Fallas y Soporte.',
    sinTelefono > 0 && (cliente ? 'No tiene teléfono guardado: elige su chat en WhatsApp.' : `${sinTelefono} sin teléfono guardado.`),
    cliente?.otras > 0 && `Tiene ${cliente.otras === 1 ? 'otra falla abierta' : `otras ${cliente.otras} fallas abiertas`}.`,
  ].filter(Boolean);
  return {
    texto: `${cliente ? `Preparé el mensaje para ${cliente.nombre}` : `Preparé el mensaje para ${nClientes(clientes.length)} de la cuenta ${falla.cuentaId}, uno por uno`} por la falla ${que}. ${notas.length ? `${notas.join(' ')} ` : ''}Revísalo y envíalo tú.`,
    envioFalla: { tipo: datos.tipo, fecha: datos.fecha, abierta, mensaje, clientes }, ...extra,
  };
}

const PIDE_LISTA = /\ba (quien|quienes|cuantos)\b.*\b(avis|escrib|envi|mand)\w*\b.*\b(fallas?|soluci\w*|reportes?|arregl\w*)\b/;
const pideAvisados = (texto) => PIDE_LISTA.test(plano(texto));
async function avisados(texto) {
  const dicho = periodoDe(texto), p = dicho.dicho ? dicho : periodoDe('ultimos 30 dias'), cuando = p.tipo === 'dias' ? p.nombre : `en ${p.nombre}`, dia = (f) => new Date(f).toLocaleDateString('en-CA');
  const l = (await AvisoFalla.findAll({ order: [['id', 'DESC']], raw: true })).filter(a => enPeriodo(p, dia(a.createdAt))), nota = 'Cuento los mensajes que se abrieron o copiaron desde la aplicación, no si WhatsApp los entregó.';
  if (!l.length) return { texto: `No hay avisos de fallas registrados ${cuando}. ${nota}`, enlaces: ENLACES };
  const [fallas, filas, clientes] = await Promise.all([FallaCuenta.findAll({ where: { id: [...new Set(l.map(a => a.fallaId))] }, attributes: ['id', 'tipo'], raw: true }), Planificador.findAll({ attributes: ['idPantalla', 'nombre', 'apellido', 'nickname'], raw: true }), buscarClientes(null)]);
  const tipos = new Map(fallas.map(f => [f.id, f.tipo])), nombres = new Map([...filas.map(f => [`p:${f.idPantalla}`, nombreCompleto(f) || f.nickname]), ...clientes.map(c => [`c:${c.customerId}`, c.nombre])]);
  return {
    texto: `${cuando[0].toUpperCase()}${cuando.slice(1)} se le escribió por fallas a ${nClientes(new Set(l.map(a => a.clave)).size)}. ${nota}`,
    ...recortar(l.map(a => ({ titulo: nombres.get(a.clave) || a.clave.slice(2), detalle: `${{ arreglada: 'ya quedó', confirmar: 'le preguntamos si ya quedó' }[a.etapa] || 'aviso o pasos'}: ${tipos.get(a.fallaId) || 'falla borrada'}, ${dia(a.createdAt)}`, a: a.clave.startsWith('c:') ? ruta(a.clave.slice(2)) : undefined }))), enlaces: ENLACES,
  };
}

module.exports = { avisoFalla, avisados, pideAviso, pideAvisados };
