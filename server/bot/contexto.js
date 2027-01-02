// Seguir la conversación: "¿y mañana?", "¿cuánto debe?" o "¿y Ana?" se entienden
// por la pregunta anterior. El navegador manda de vuelta el `contexto` de la
// última respuesta; aquí se revisa porque llega de afuera. No se guarda nada.
const { MAX_PASOS, sigueLista } = require('./lista');
const { MESES, MAX_VER_MAS, plano, palabras } = require('./texto');

// Qué quieren saber de un cliente
const ASPECTOS = [
  ['cuenta', /\b(que|cual) (cuenta|pantalla)\b|\b(nickname|perfil)\b/],
  ['al_dia', /\bal dia\b/],
  ['lugar', /\b(de donde|donde vive|ciudad|pais)\b/],
  ['renovaciones', /\b(cuantas veces|cuantas renovaciones)\b/],
  ['medio', /\b(con que|por donde|como|que medio|medio de pago)\b.*\b(paga|pago|pagado)\b|\bmedio de pago\b/],
  ['id', /\b(id|codigo) (de|del|tiene)\b|\b(que|cual) (es (el|su) )?(id|codigo)\b/],
  ['inicio', /\b(empezo|empezaron|empieza|comenzo|arranco|fecha de inicio|inicio del plan)\b/],
  ['baja', /\b(se fue|se retiro|se dio de baja|cancelo el (servicio|plan)|dejo el servicio|motivo de (la |su )?baja|volvio)\b/],
  ['deuda', /\b(debe|deuda|deudas|adeuda|saldo)\b/],
  ['telefono', /\b(telefono|celular|movil|whatsapp|numero)\b/],
  ['pago', /\b(ultimo pago|ultima vez que pago|cuando pago|cuanto pago|pago|renovo)\b/],
  ['vence', /\b(vence|vencen|vencio|vencimiento|dias le quedan|hasta cuando|le quedan|se le acaba|termina)\b/],
  ['plan', /\b(plan|pantallas)\b/],
  ['fallas', /\b(fallas?|reportes?|problemas?)\b/],
  ['equipos', /\b(equipos?|fire tv|garantia|dispositivos?)\b/],
  ['antiguedad', /\b(desde cuando|hace cuanto|antiguedad|cuanto lleva|cuanto ha pagado|total pagado|cuanto me ha)\b/],
];
const aspectoDe = (texto) => {
  const t = plano(texto);
  if (/\bdebe\b/.test(t)) return 'deuda'; // "¿desde cuándo debe?" no es su antigüedad
  if (ASPECTOS.at(-1)[1].test(t)) return 'antiguedad';
  return ASPECTOS.find(([, re]) => re.test(t))?.[0] || null;
};

function leerContexto(c, consultas) {
  if (!c || typeof c !== 'object') return {};
  const texto = (v, max) => (typeof v === 'string' && v.length <= max ? v : undefined);
  const conocida = (v) => (texto(v, 40) && Object.hasOwn(consultas, v) ? v : undefined), intencion = conocida(c.intencion);
  // La lista de la que se venía hablando, y lo que ya se le pidió
  const b = c.base && typeof c.base === 'object' ? { intencion: conocida(c.base.intencion), texto: texto(c.base.texto, 300) } : null;
  const pasos = Array.isArray(c.pasos) ? c.pasos.slice(0, MAX_PASOS).filter(p => texto(p, 300)) : [];
  return {
    intencion, lista: c.lista === true, ...(b?.intencion && b.intencion !== 'de_esos' && b.texto && { base: b, pasos }),
    texto: texto(c.texto, 300), clienteId: texto(c.clienteId, 60), aspecto: ASPECTOS.some(([a]) => a === c.aspecto) ? c.aspecto : undefined,
  };
}

// Las que cambian de respuesta con otro período
const CON_PERIODO = new Set(['por_vencer', 'cuentas_padre', 'por_cobrar', 'finanzas', 'bajas', 'motivos_baja', 'ventas_equipos', 'nuevos', 'medios_pago', 'planes_vendidos', 'mejores_clientes', 'explicar', 'pagos_lista', 'ventas_quien', 'fallas_resumen', 'investigar', 'recargas_hechas', 'margen', 'lineas', 'historial', 'contactos', 'accesos_claves', 'ofertas', 'ventas_dia', 'fallas_equipo', 'fallas_lugar', 'fallas_resueltas', 'recuperados', 'ingresos_pais', 'tasa_renovacion', 'tasa_recuperacion', 'calendario', 'cascada']);
const RELLENO = new Set('y e a al de del el la los las en para por entonces que tal pero ahora solo tambien fue es era son este esta ese esa cuanto cuantos como mejor'.split(' '));
const PERIODO = new Set([...MESES, ...'hoy ayer manana pasado anterior semana quincena mes meses ano anos dia dias proximo proxima proximos proximas ultimo ultimos ultimas antes total siempre dos tres cuatro cinco seis quince treinta sesenta noventa semanas anos quincenas viene entrante siguiente lunes martes miercoles jueves viernes sabado domingo'.split(' ')]);
// "te dije 90 días", "no, era noviembre": corrige lo anterior; lo que queda es el dato
const CORRIGE = /^(?:no,? |pero |oye |chiki )*(?:(?:yo )?te (?:dije|pregunte|pedi|hable|estoy (?:diciendo|preguntando|pidiendo)|digo|pregunto)|(?:yo )?(?:dije|pregunte|pedi|quise decir|queria decir|quiero|digo)|era|eran|es|son)\b(?: (?:que|por|de|los|las|el|la|en|son|eran|era|a))*\s+/;
const corregido = (t) => (CORRIGE.test(t) ? t.replace(CORRIGE, '').trim() : /^no,? /.test(t) ? t.replace(/^no,? /, '') : null);
const soloPeriodo = (texto) => {
  const ws = palabras(texto).filter(w => !RELLENO.has(w));
  return ws.length > 0 && ws.every(w => PERIODO.has(w) || /^\d{1,4}$/.test(w)) && ws.some(w => PERIODO.has(w) || /^20\d\d$/.test(w));
};

// null: no depende de lo anterior
function seguir(texto, previo, { nombre, esCliente, propia }) {
  const t = plano(texto).replace(/[¿?¡!.]/g, '').trim();
  if (!previo.intencion) return null;
  const base = previo.base || (previo.lista && previo.texto && previo.intencion !== 'de_esos' ? { intencion: previo.intencion, texto: previo.texto } : null);
  if (base && !esCliente && sigueLista(texto)) return { intencion: 'de_esos', texto, base, pasos: [...(previo.pasos || []), texto].slice(-MAX_PASOS) };
  if (previo.texto && /^(ver|ve|muestra(me)?|dame|dime|quiero ver)?\s*(mas|los demas|las demas|todos|todas|la lista completa|el resto)$/.test(t)) {
    return { intencion: previo.intencion, texto: previo.texto, clienteId: previo.clienteId, aspecto: previo.aspecto, base: previo.base, pasos: previo.pasos, max: MAX_VER_MAS };
  }
  if (/^(y )?(eso )?por que( eso| paso)?$/.test(t)) {
    if (previo.intencion === 'bajas') return { intencion: 'motivos_baja', texto: previo.texto };
    if (['finanzas', 'comparar', 'explicar', 'mejor_mes'].includes(previo.intencion)) return { intencion: 'explicar', texto: previo.texto };
  }
  // Soporte: "sigue igual", "ya funciona" y "a él también..." hablan de la misma falla
  if (previo.intencion === 'guia_falla' && previo.texto) {
    const paso = /^(ya|si|listo)?,? ?(ya )?(le |me )?(funciono|funciona|sirvio|sirve|quedo|se arreglo|se soluciono|quedo bien|quedo listo|1|uno)( gracias)?$/.test(t) ? 'funciona'
      : /^(no,? ?)?(todavia |aun )?(le |me )?(sigue|siguio|continua|esta) (igual|mal|fallando|lo mismo)$|^(todavia |aun )?no (le |me )?(funciono|funciona|sirvio|sirve|se arreglo)( nada)?$|^(2|dos)$/.test(t) ? 'igual' : null;
    if (paso) return { intencion: 'guia_falla', texto: previo.texto, clienteId: previo.clienteId, paso };
  }
  const otro = corregido(t);
  if (CON_PERIODO.has(previo.intencion) && (soloPeriodo(t) || (otro && soloPeriodo(otro)))) {
    // "vencidas" o "con plan anual" de antes siguen valiendo; cambia solo la fecha
    const plan = previo.texto?.match(/\bplan(?:es)? (?:mensual|semestral|anual)(?:es)?\b/)?.[0];
    return { intencion: previo.intencion, texto: `${otro && soloPeriodo(otro) ? otro : texto}${plan && previo.intencion === 'por_vencer' ? ` ${plan}` : ''}`, corrige: !!(otro && soloPeriodo(otro)) };
  }
  if (!previo.clienteId) return null;
  // "se le congela" después de hablar de Ana es lo que le pasa a Ana
  if (propia === 'guia_falla' && !nombre.length && (previo.intencion === 'guia_falla' || /\b(le|lo|la|el|ella)\b/.test(t))) return { intencion: 'guia_falla', texto, clienteId: previo.clienteId };
  // "¿y Luis?" repite lo que se preguntó del anterior
  if (esCliente && /^y\b/.test(t)) return { intencion: 'cliente', texto, aspecto: aspectoDe(texto) || previo.aspecto };
  // "¿cuánto debe?" habla del cliente anterior; "¿quién debe?" y "¿cuánto debo?" no
  const aspecto = aspectoDe(texto);
  const general = /\b(quien|quienes|clientes|cuantos clientes|me deben|debo|deben|todos|hay|cuentas|este mes|precio|cuesta|vale|registr\w*|vend\w*|planes|error)\b/.test(t);
  if (aspecto && !general && !nombre.length && palabras(t).length <= 9) return { intencion: 'cliente', texto, clienteId: previo.clienteId, aspecto };
  return null;
}

module.exports = { CORRIGE, aspectoDe, leerContexto, seguir };
