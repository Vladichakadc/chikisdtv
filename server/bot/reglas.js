// Preguntas con un dato concreto: un código, una fecha, un valor, un plan. Se
// reconocen por el dato y no por parecido, para no contestar otra cosa. Van
// antes que el motor; lo que no encaja aquí sigue a cerebro.js.
const { temaNoc } = require('./consultasNoc');
const { CuentaPadre, Planificador, TablaCliente } = require('../models');
const { diasDichos, fechaDe, mesesDe, aniosDe, rangoVence, umbralDias, umbralMonto, planDe, periodoDe, tipoFallaDe, porCodigo } = require('./entidades');
const { contadorDe } = require('./contador');
const { pideBajasActivas } = require('./bajasActivas');
const { pideAnioPasado } = require('./superados');
const { pideAviso, pideAvisados } = require('./avisoFalla');
const { pideComprobante } = require('./comprobante');
const { guia } = require('./guia');
const { puedeExplorar } = require('./explorar');
const { temaDe } = require('./investigar');
const { calculoDe } = require('./consultasCalculo');
const { moduloDe, pendiente } = require('./consultasModulos');
const { registroDe } = require('./consultasRegistro');
const { analisisDe } = require('./consultasAnalisis');
const { lineaDe } = require('./linea');
const { medioDicho } = require('./medios');
const { graficoDe } = require('./consultasGraficos');
const { panelDe } = require('./consultasPaneles');
const { deLaPagina } = require('./consultasPaginas');
const { comoDe, pedidoDe } = require('./mensajeCliente');
const { reconocer } = require('./sintomas');
const { plano, palabras } = require('./texto');

const limpio = (t) => plano(t).replace(/[¿?¡!.,;:]+(?= |$)|[¿¡]/g, '').trim();

// Cuenta padre o pantalla que nombra. `pedido`: la escribió, exista o no.
async function codigosDe(texto) {
  const t = limpio(texto), ws = palabras(t), dicho = t.match(/\b(?:cuentas?|pantallas?)(?: padre)? ([a-z]{1,4}-?\d+(?:-\d+)?)\b/)?.[1];
  // Un número suelto puede ser un ID o unos días: hace falta letra y número
  const posibles = ws.filter(w => /^[a-z]+-?\d+(-\d+)?$/.test(w));
  if (!posibles.length) return { cuentas: [], pantallas: [], pedido: null };
  const [cuentas, filas] = await Promise.all([
    CuentaPadre.findAll({ attributes: ['cuentaId'], raw: true }), Planificador.findAll({ attributes: ['idPantalla', 'cuentaId'], raw: true })]);
  const ids = [...new Set([...cuentas, ...filas].map(c => c.cuentaId).filter(Boolean))];
  return { cuentas: porCodigo(posibles, ids, x => x), pantallas: porCodigo(posibles, filas.map(f => f.idPantalla), x => x), pedido: dicho || null };
}

// "¿cuántos clientes tengo en España?": el lugar escrito y si alguien es de ahí
async function lugarDe(texto) {
  const t = limpio(texto), m = t.match(/\b(viven?|clientes?|quienes (?:son|estan)|cuantos)\b.*? (?:en|de|del) (?:la ciudad de |el pais |el )?([a-z][a-z ]{2,})$/);
  if (!m) return null;
  const filas = await TablaCliente.findAll({ attributes: ['ciudad', 'pais'], raw: true });
  const sabidos = new Set(filas.flatMap(f => [plano(f.ciudad), plano(f.pais)]).filter(Boolean));
  const donde = [...sabidos].find(s => t.endsWith(` ${s}`));
  return donde || (/\bviven? en\b/.test(t) ? m[2] : null);
}

// Un dato que solo tiene la tabla de Pagos: un medio con fecha, un valor, una pantalla
// "a nombre de quién fue la venta de hoy", "a quién le vendí ayer", "quién compró esta semana"
function pideQuienCompro(t) {
  const dice = (re) => re.test(t), cuando = periodoDe(t).dicho || dice(/\bultim[oa]s?\b/);
  if (dice(/\b(no|nunca|menos|mejor|promedio|por que|se (fue|fueron)|volvi\w*|cuant[oa]s?|vendedor\w*|cuentas? padre)\b/) || dice(/\b(quien|quienes) (me |nos |lo |la )?(vend\w*|hizo la venta|hicieron las? ventas?)\b/)) return null;
  const aQuien = dice(/\ba (quien(es)?|(que|cual(es)?) clientes?)\b.*\b(vendi|vendimos|vendieron|vendio|vendo|vendemos|venta|ventas)\b/);
  const deQuien = dice(/\b(a nombre de quien(es)?|de quien(es)?|de (que|cual) clientes?)\b/) && dice(/\b(ventas?|compras?)\b/);
  const compro = dice(/\b(quien(es)?|(que|cual(es)?) (clientes?|personas?))\b.*\b(compr(o|aron|a|an)|compras?)\b/);
  if (!aQuien && !deQuien && !compro) return cuando && periodoDe(t).tipo === 'dias' && dice(/^(y )?(cual|cuales) (fue|fueron|es|son) (la|las) ventas?\b/) && !dice(/\b(mas|mayor|total|equipos?|contra|vs)\b/) ? 'ventas_quien' : null;
  if (dice(/\bmas\b/)) return dice(/\bmas (que|de)\b/) ? null : 'mejores_clientes';
  return lineaDe(t) === 'equipos' ? 'equipos_lista' : cuando || aQuien || deQuien ? 'ventas_quien' : null;
}

async function pideListaDePagos(t, { pantallas }) {
  const dice = (re) => re.test(t), pago = dice(/\b(pagos?|pagaron|pagado|renovo|renovaron|renovaci\w*|activaci\w*)\b/);
  if (dice(/\b(quien|quienes) (me |nos )?(pago|pagaron|paga|pagan|ha pagado|han pagado) mas\b(?! (que|de)\b)/)) return 'mejores_clientes';
  if (dice(/\b(que|cual) plan\b.*\b(vend\w*|sale|salio) mas\b(?! que\b)/)) return 'planes_vendidos';
  if (dice(/\bcambios? de plan\b/) && dice(/\b(cuant[oa]s|que|hubo|lista|muestra\w*|ultim\w*)\b/)) return 'pagos_lista';
  if (periodoDe(t).dicho && dice(/\bcuant[oa]\b.*\b(entro|entraron|pagaron|recib\w*|recaud\w*)\b/) && (planDe(t) || dice(/\b(renovaci\w*|activaci\w*)\b/))) return 'pagos_lista';
  // "los pagos de este mes" son los pagos, uno por uno, y no quién pagó más
  if (periodoDe(t).dicho && dice(/^(muestrame |dame |ver |quiero ver |lista de )?(los |las )?(pagos?|renovacion(es)?|activacion(es)?)( de licencias?)?( (de|del|en|entre|hechos|hechas|recibidos)\b|$| (hoy|ayer)\b)/) && !dice(/\b(por|mas|menos|mejor|promedio|equipos?|contra|vs)\b/)) return 'pagos_lista';
  if (!pago || dice(/\b(como|promedio|falta\w*|deben?|no)\b/)) return null;
  if (dice(/\bcortesias?\b/) || dice(/\bsin (el )?medio\b/) || (umbralMonto(t) && dice(/\b(pagos|renovaciones|activaciones)\b/)) || dice(/\bpagos? (de licencias? )?(mas (alto|bajo|grande|caro)s?|mayor|menor)\b|\bmayor pago\b/)) return 'pagos_lista';
  if (pantallas.length && !dice(/\bvence\w*\b/)) return 'pagos_lista';
  if (dice(/\b(quien|quienes|cuantos|cuantas|muestra\w*|lista|pagos|renovaciones)\b/) && !dice(/\bcuant[oa]\b/) && periodoDe(t).dicho && medioDicho(t, [])) return 'pagos_lista';
  return null;
}

const PODRIAN_IRSE = /\b(peligro|a punto) de (irse|perder\w*|cancelar|retirarse)\b|\b(quien(es)?|que clientes|cuales clientes|clientes que) (se )?(me )?(pueden?|podrian?|van?|vayan) (a )?(ir|irse|cancelar|retirar\w*|abandonar\w*|dejar(me|nos)?( el servicio)?)\b|\bclientes? (en|con( mas)?) riesgo\b|\briesgo (alto )?de (irse|perder\w*|cancelar)\b/;
async function regla(texto, { esCliente = false, ruta } = {}) {
  const t = limpio(texto), dice = (re) => re.test(t);
  const tipo = tipoFallaDe(t);
  if (!esCliente && /^(y |oye |chiki |hola )*((tu )?(tienes?|te (da|dio)|sientes?) (hambre|sueno|cansancio|sentimientos|emociones)|(tu )?estas (cansad[oa]|aburrid[oa]|feliz|triste|bien)|como (te sientes|estas|amaneciste))( chiki| hoy| ahora)*$/.test(plano(texto).replace(/[¿?¡!.,]/g, '').trim())) return 'animo';
  if (!esCliente && dice(/^(y |oye |chiki )*(como (esta|va|amanecio) el (clima|tiempo)|(que|cual es el) (clima|tiempo|temperatura) (hace|hay|esta|es|tiene|en|de|hoy|ahora)|clima|el clima|temperatura|dime el clima|revisa el clima|(va a llover|esta lloviendo|llueve|hace (frio|calor))|que temperatura)\b(?!.*\b(negocio|cliente|cuenta|equipo|fire|box)\w*\b)/)) return 'clima';
  if (pideAvisados(t)) return 'avisados';
  if (pideAviso(t)) return 'aviso_falla';
  if (pideComprobante(t)) return 'comprobante';
  if (dice(/\b(redact\w*|escrib\w*|prepar\w*|arm(a|ame|ar)|haz(me)?|dame|necesito|quiero|hacer(me)?|crea(me)?)\b.*\bmensajes?\b|^mensaje (de|para)\b|^(y )?que le (escribo|digo|mando|pongo) a\b/)) return 'mensaje';
  if (pendiente(t)) return 'por_aprender';
  if (!esCliente && pideBajasActivas(t)) return 'bajas_activas';
  const panel = esCliente ? null : graficoDe(t) || panelDe(t);
  if (panel) return panel;
  const contable = esCliente ? null : contadorDe(t);
  if (contable) return contable;
  if (!esCliente && pideAnioPasado(t)) return 'anio_pasado';
  // Una cuenta por hacer: precio, cuánto falta, una semana contra otra
  const cuenta = esCliente ? null : calculoDe(t);
  if (cuenta) return cuenta;
  if (!esCliente && dice(/\b(ventas?|ingresos|vendi(mos|do)?|vendo|entro|entraron|facture|gane|ganancias?)\b.*\b(por|cada|de cada) mes\b|\b(ventas?|ingresos|ganancias?) (mensuales|mes a mes|de los ultimos (\d+|tres|seis) meses)\b/) && !dice(/\b(plan(es)?|equipos?|fire\w*|ciudad|pais|promedio|mas|mejor|peor|menos|por (nequi|\w*bank|daviplata|bancolombia|paypal)|de clientes)\b/) && !(await puedeExplorar(t))) return 'ventas_mes';
  if (!esCliente && dice(/\bvencen?\b.*\by? ?(cuanto|cuanta plata) (suman?|es|seria|entra\w*|recib\w*|da|dan)\b/)) return 'por_cobrar';
  if (!esCliente && dice(PODRIAN_IRSE)) return 'riesgo';
  if (!esCliente && dice(/\bcuant[oa]\b.*\b(entra\w*|recib\w*)\b.*\brenuevan?\b/)) return 'por_cobrar';
  // "te dije…" sin que se sepa qué corrige: se reconoce el error, no se contesta otra cosa
  if (!esCliente && dice(/^(no )?(yo )?te (dije|pregunte|pedi|estoy (diciendo|preguntando|pidiendo))\b/)) return 'correccion';
  // "¿quién es el que más me debe?": pide un nombre, no se deja al parecido
  if (!esCliente && dice(/^(y )?(quien(es)?|(cual|cuales|que) (es (el |la )?)?clientes?|el cliente|los clientes)\b.*\b((mas|menos) (me |nos )?deben?|deben? (mas|menos))\b/)) return 'deudas';
  if (!esCliente && dice(/\bcomo\b.*\b(emparej|vincul|sincroniz|configur|reconfigur)\w*\b.*\b(control|mando)\b/)) return 'guia_falla';
  if (!esCliente && dice(/^(quien(es)?|que clientes|cuantos clientes|clientes|cuantos)( que)? (estan?|van?|siguen?) al dia$/)) return 'explorar';
  if (!esCliente && dice(/\b(mejor|peor|mas|menos)( \w+)? que (el|la|en el|en la|lo del) (mes|ano|semana|quincena|anterior|pasad[oa])\b/) && !dice(/\b(semana|quincena|client\w*|fallas?|bajas?)\b/)) return 'comparar';
  // "¿en qué mes me fue mejor?" no reparte clientes por mes
  if (!esCliente && dice(/\b(en )?(que|cual) mes\b.*\b(mejor|peor|mas|menos)\b/) && !dice(/\b(client\w*|bajas?|fallas?|equipos?|recargas?|gast\w*|plan(es)?|que \w+)\b(?!.*\b(vend\w*|fue|gan\w*)\b)/)) return 'mejor_mes';
  if (!esCliente && dice(/\b(que|cual) bancos?\b.*\bmas\b/)) return 'medios_pago';
  if (!esCliente && dice(/\bpag\w* mas (por|con) \w+ (o|que) (por |con )?\w+/)) return 'medios_pago';
  // "¿por dónde me pagan los equipos?" y "¿cuánto entró por equipos?" preguntan por la plata, no por el inventario
  if (!esCliente && dice(/\b(por donde|por (que|cual) medio|con que)\b.*\bpag\w*\b.*\bequipos?\b/)) return 'medios_pago';
  if (!esCliente && dice(/\b(cuanto|cuanta plata|ingresos?|recaudo)\b.*\b(por|de|en|con) (los |la venta de |las ventas de |venta de |ventas de )?(equipos?|dispositivos?)\b/) && dice(/\b(entr\w*|ingres\w*|recaud\w*|factur\w*|hicimos|vendi\w*)\b/) && !dice(/\b(licencias?|por que|inventario|bodega|cost\w*|pais(es)?|ciudad(es)?|canal|medios?|dia(s)?|client\w*|de (colombia|honduras))\b/)) return periodoDe(t).tipo === 'dias' ? 'ventas_dia' : 'ventas_equipos';
  if (!esCliente && dice(/\ba quien(es)? (ya )?se les? (vencio|paso|acabo|termino)\b/) && !periodoDe(t).dicho) return 'vencidas';
  if (!esCliente && dice(/^(y |chiki )?(ponme al dia|que hay de nuevo|que novedades (hay|tienes)|novedades|alertas|que alertas (hay|tienes)|(que es )?lo mas importante( de)? hoy|resumen de hoy|que paso (hoy|esta semana)|hay algo (raro|urgente|importante|fuera de lo normal)( hoy)?)$/)) return 'al_dia';
  if (!esCliente && dice(/\b(mis calificaciones|como he calificado|(has|he) (acertado|fallado)|que tal (tus|han sido tus) respuestas|en que (temas )?(fallas|te equivocas) mas)\b/)) return 'opiniones';
  // Lo que pregunta un cliente sobre su equipo o su servicio, no sobre el CRM
  if (comoDe(t)) return 'como_equipo';
  if (pedidoDe(t)) return 'mensaje_cliente';
  if (!/\berror\b/.test(t) && guia(t)) return 'como_se_hace';
  // "el fire se queda en el logo" es una falla, no una pregunta por el inventario
  if (/^(si|no|ok|okey|okay|vale|dale|listo|bueno|bien|ya|claro|perfecto|entendido|de acuerdo|aja)$/.test(t)) return 'entendido';
  if (!esCliente && /^(chiki )?(puedes |sabes |ponte a |quiero que )?(baila|bailas|bailar|bailes|bailame|salta|saltas|saltar|saltes|brinca|brincar)( chiki| un poco| para mi| por favor)*$/.test(t)) return 'baila';
  if (!esCliente && /\bno (han|ha) (vuelto|regresado) a (comprar|pagar|renovar)\b/.test(t)) return 'vencidas';
  if (!esCliente && temaNoc(t)) return 'noc';
  // Lo que las páginas traen escrito, con las cifras de la misma página
  const pagina = esCliente ? null : deLaPagina(t, ruta);
  if (pagina) return pagina;
  const visto = reconocer(t), reporta = !!(visto.tipo || visto.opciones), modulo = analisisDe(t, { esCliente }) || registroDe(t, { esCliente }) || (esCliente ? null : moduloDe(t));
  if (modulo && !(reporta && ['equipos', 'explicar'].includes(modulo))) return modulo;
  if (temaDe(t, { esCliente })) return 'investigar';
  // "a Luis se le congela la imagen": primero cómo ayudarlo
  if (esCliente) return !dice(/\bfallas\b/) && (reporta || dice(/\b(tiene|con) (una |un )?(falla|problema|dano)\b|\bque le pasa\b/)) ? 'guia_falla' : null;
  if (dice(/\berror\D{0,12}\d{3}\b|\btime ?out\b/)) return null;

  if (dice(/^(necesito |quiero |dame )?(ayuda|soporte)( tecnico| nivel (1|uno))?( (con|para|a) (una? )?(falla|problema|cliente))?$|\b(un|mi|el) cliente tiene (una fallas?|un problemas?)$/) && t !== 'ayuda' && t !== 'dame ayuda') return 'guia_falla';

  const c = await codigosDe(t);
  if (reporta && c.pantallas.length) return 'guia_falla';
  const compro = reporta ? null : pideQuienCompro(t);
  if (compro) return compro;
  const pagosDe = await pideListaDePagos(t, c);
  if (pagosDe) return pagosDe;
  if (!tipo && (c.cuentas.length || c.pantallas.length || c.pedido)) {
    if (dice(/\bque hago\b|\bno (tiene|carga|abre|funciona|sirve)\b/)) return 'guia_falla';
    return dice(/\b(fallas?|falla(do|ndo)|problemas?|danos?)\b/) ? 'fallas_resumen' : 'cuenta';
  }

  if (dice(/^(y )?(que|cuales|muestra\w*|dame|dime|ver|lista\w*)\b.*\bno (te |las |los )?(entend\w*|entiend\w*|supiste|sabes|pudiste|contestaste|respondiste|has (entendido|podido))\b/)) return 'no_entendidas';
  if (!reporta && dice(/\b(eso no (es|era)|no (es|era) (eso|lo que)|no te pregunte|estas? (equivocad|mal)\w*|te equivocaste|respuesta (esta )?(mal|equivocada)|no entendiste)\b/)) return 'correccion';
  if (dice(/^(quien eres|como te llamas|eres (un )?(robot|bot|humano|persona))\b/)) return 'ayuda';
  if (dice(/\b(que (dia|fecha|hora) (es|son|estamos)|a como estamos|en que fecha estamos)\b/) && !dice(/\ben (?!colombia|bogota|que\b)[a-z]+$/)) return 'fecha';
  if (dice(/\bvoy a (vender|perder|ganar|facturar)\b/) && !dice(/\bmeta\b/)) return 'pronostico';
  if (dice(/\b(que|cual) cuentas?\b.*\b(deja|dejan|gana\w*|rentables?|margen)\b/)) return 'ganancia_cuenta';

  // Varios datos a la vez, o un reparto que no tiene respuesta propia
  if (await puedeExplorar(t)) return 'explorar';

  // Lo que cuenta un cliente, en sus palabras. "¿qué cuentas están sin señal?" pide una lista
  if (reporta && !dice(/^(y )?(que|cuales|cuantos) (cuentas?|clientes?|fallas?|pantallas?)\b|\b(traduc\w*|por que se)\b/)
    && dice(/^((y|pero|ahora|veo que|resulta que) )?((la|el|mi|su|un|al?) )?(eso|esto|hora|fecha|cambie de|aplicacion|app|flujo\w*|fire\w*|tv|tele\w*|equipo|box|stick|control|mando|solo|canal\w*|pelicula\w*|imagen|pantalla|audio|sonido|internet|wifi|cuenta|client\w*|se|no|sin|ya|esta|sale|le|les|me|pide|dice)\b|\b(se|no) (le|les|me|nos)\b|\bya no\b|\baparat\w*|\bno (me |le |se )?(abre|entra|carga|coge)n?\b|\byo (ya )?pague\b|\bse (ve|oye|queda|cae|sale|corta)\b|\b(le|les|me) (sale|aparece|dice|pide|falla)\b|\bdice que\b|\b(que|como) (hago|hacer|arregl\w*|solucion\w*|ayud\w*)\b/)) return 'guia_falla';

  const p = periodoDe(t), dias = umbralDias(t), plan = planDe(t), deEquipo = dice(/\b(equipos?|fire ?(tv|stick)?|televisor(es)?|aparatos?|dispositivos?|garantias?)\b/);
  if (deEquipo) {
    if (dice(/\b(rar[oa]s?|molestando|fallando|danad[oa])\b/) && !dice(/\b(cuant[oa]s|que|cuales|quien\w*)\b/)) return 'guia_falla';
    if (dice(/\bgarantias?\b/) && dice(/\b(vence\w*|acaba\w*|termina\w*|quien\w*|clientes)\b/)) return 'equipos_lista';
    if (dice(/\b(ultim[oa]s?|a quien|quien(es)?|recientes?)\b/) && dice(/\b(vend\w*|compr\w*|ventas?)\b/)) return 'equipos_lista';
    if (dice(/\b(vend(i|imos|ido|idos)|ventas?)\b/)) return 'ventas_equipos';
    return null;
  }
  if (dice(/\bfallas?\b|\bfallan\b/) && (dice(/\b(mas|comun(es)?|frecuentes?|repite\w*|repetid\w*)\b/) || (p.dicho && dice(/\b(hubo|cuantas|tuvimos|fallas de|reportaron)\b/) && !dice(/\b(abiert\w*|pendient\w*|sin)\b/)))) return 'fallas_resumen';
  if (tipo && dice(/^(que|cuantos|cuantas|quien|quienes|cuales)\b/) && dice(/\b(estan|esta|siguen|sigue|tienen)\b/) && !dice(/\b(hago|significa|es el error)\b/)) return 'fallas_abiertas';

  if (dice(/\b(ciudad|ciudades|pais|paises)\b/) || await lugarDe(t)) return 'lugar';
  if (dice(/\bsin (el |su )?(telefono|celular|movil|whatsapp|numero)\b|\bno tienen? (telefono|celular|movil|whatsapp|numero)\b/)) return 'sin_telefono';
  if (dice(/\bcortesias?\b/)) return 'cortesias';

  const cuentas = dice(/\bcuentas?\b|\bcreditos?\b|\bmeta\b/);
  if (!cuentas && dice(/\bvenci(o|eron|d[oa]s?)\b/) && (dias || plan || (p.dicho && !p.enCurso))) return 'vencidas';
  if (!cuentas && !dice(/\bcuant[oa] (plata|entra\w*|recib\w*|cobr\w*)\b|\bcuanto\b/) && dice(/\b(vencen?|venceran|vencimientos?|renuevan?|se (le|les) (acaba|termina)|(toca|tienen? que) (pagar|renovar))\b/) && (plan || diasDichos(t) != null || rangoVence(t) || dice(/\b(hoy|manana|lunes|martes|miercoles|jueves|viernes|sabado|domingo)\b/))) return 'por_vencer';
  if (dice(/\b(deben?|debiendo|deudas?|deudor(es)?)\b/) && (umbralMonto(t) || dias)) return 'deudas';

  if (dice(/\bcuant[oa]\b.*\b(me|nos) deben?\b/)) return 'deudas';
  if (dice(/\bclientes? nuevos?\b.*\bpag/)) return 'nuevos';
  if (dice(/\bclientes?\b.*\bse (fue|retiro)\b.*\brecientes?\b|\bultim[oa]s?\b.*\b(se (fue|fueron)|bajas?)\b/)) return 'bajas';

  if (dice(/\bpromedio\b/) && dice(/\b(vend\w*|ventas?|gan\w*|ingres\w*|entra\w*|factur\w*)\b/)) return 'promedio';
  if (dice(/\b(vendo|gano|facturo|entra) (al|por|cada) (dia|mes|semana)\b/)) return 'promedio';
  if (!dice(/\b(no|si|mas|mejor|deben?|donde|falta\w*|sin)\b/)) {
    if (dice(/\b(quien|quienes|que clientes|cuantos( clientes)?)\b.*\b(pago|pagaron|pagado|renovo|renovaron|renovado)\b/)) return 'pagos_lista';
    if (dice(/\bcuant[oa]s (renovaciones|pagos)\b/) && !dice(/\b(vienen|esperan|hay por)\b/)) return 'pagos_lista';
    if (dice(/\bultim[oa]s? (\d+ )?(pagos?|ventas?|renovacion(es)?)\b|\b(pagos?|renovaciones) (de|del) (hoy|ayer)\b/)) return 'pagos_lista';
    if (p.dicho && dice(/\bpagos\b.*\b(entraron|hubo|recibi|llegaron|tuve)\b/)) return 'pagos_lista';
  }
  // "ventas del 2025", "cuánto entró esta quincena": con fecha, y nada más que separar
  const varios = !fechaDe(t) && (mesesDe(t).length > 1 || aniosDe(t).length > 1);
  if (p.dicho && !varios && dice(/^(cuant[oa]|ventas|ingresos|ganancias?)\b/) && dice(/\b(vendi(mos|do)?|gane|ganamos|entro|entraron|facture|hice|hicimos|ventas|ingresos|ganancias?)\b/) && !dice(/\b(por|mas|menos|mejor|peor|client\w*|nuevos?|meta|caja|promedio|plan(es)?|compar\w*|contra|vs|frente|creditos?|recargas?)\b/)) return 'finanzas';
  if (dice(/\b(client\w*|quien\w*|cuant[oa]s)\b.*\b(tienen?|con|hay)\b.*\b(\d+|dos|tres|cuatro|cinco|seis|varias|mas) (de una )?pantallas?\b|\bmas de una pantalla\b/) && !dice(/\b(precio|cobro|vencid\w*|libres?)\b/)) return 'varias_pantallas';
  if (dice(/\b(client\w*|quien\w*|cuantos|gente)\b/) && !dice(/\b(prefier\w*|gusta\w*|compra\w*|vend\w*|precio|renov\w*|pag\w*|fueron|cancel\w*)\b/) && (plan || dice(/\b(cada|por) plan\b/))) return 'por_plan';
  if (dice(/\bclientes?\b.*\bmas (antiguos?|viejos?|recientes?)\b|\bquien lleva mas tiempo\b|\bultimo cliente\b(?! que se fue)/) && !dice(/\b(fue|cancel\w*|bajas?)\b/)) return 'clientes_antiguos';
  if (dice(/\b(fueron|fue|cancelaron|retiraron|bajas?|perdi)\b.* por (?!que\b|cual\b)[a-z]{4,}/)) return 'motivos_baja';
  return null;
}

// Lo que se pidió y la respuesta no separó. Es mejor decirlo que dejar creer que
// la cifra ya viene filtrada.
const CON_FECHA = new Set(['calendario', 'cascada', 'arbol_casos', 'cambios_plan', 'ventas_quien', 'ventas_dia', 'fallas_equipo', 'fallas_lugar', 'fallas_resueltas', 'factor', 'renovacion_paso', 'cambio_ingreso', 'repiten', 'recuperados', 'meta', 'ingresos_pais', 'tasa_renovacion', 'tasa_recuperacion', 'kpis', 'arpu', 'estado_resultados', 'escenarios', 'retiro', 'impuestos', 'comprobante', 'anio_pasado', 'noc', 'comparar_fechas', 'falta_para', 'precio', 'ventas_mes', 'de_esos', 'grafico', 'graficar', 'bajas_analisis', 'bajas_tras_falla', 'fallas_quien', 'fallas_de', 'costos', 'queda', 'resultados', 'historial', 'contactos', 'accesos_claves', 'ingresos_sesion', 'ofertas', 'bajas_detalle', 'fallas_detalle', 'pagos_detalle', 'equipos', 'recargas_hechas', 'margen', 'lineas', 'por_aprender', 'por_vencer', 'vencidas', 'cuentas_padre', 'finanzas', 'bajas', 'motivos_baja', 'explicar', 'mejores_clientes', 'planes_vendidos', 'medios_pago', 'mejor_mes', 'nuevos', 'por_cobrar', 'ventas_equipos', 'comparar', 'cliente', 'pagos_lista', 'fallas_resumen', 'deudas', 'tareas', 'recargas', 'caja', 'cuenta', 'fecha', 'pronostico', 'correccion', 'como_se_hace', 'guia_falla', 'equipos_lista', 'diagnostico', 'promedio', 'saludo', 'gracias', 'ayuda', 'ganancia_cuenta', 'metas', 'gastos', 'no_entendidas', 'mensaje', 'explorar', 'investigar']);
const CON_PLAN = new Set(['ventas_quien', 'cambios_plan', 'arbol_casos', 'ventas_dia', 'factor', 'cambio_ingreso', 'ingresos_pais', 'tasa_renovacion', 'tasa_recuperacion', 'comprobante', 'precio', 'de_esos', 'fallas_de', 'margen_planes', 'por_aprender', 'pagos_detalle', 'historial', 'contactos', 'por_vencer', 'vencidas', 'planes', 'planes_vendidos', 'por_plan', 'pagos_lista', 'cliente', 'cuenta', 'mensaje', 'explorar', 'investigar', 'como_se_hace', 'correccion', 'pronostico', 'guia_falla']);
function avisos(texto, intencion) {
  const p = periodoDe(texto), partes = [];
  if (p.dicho && !p.enCurso && p.tipo !== 'todo' && p.nombre !== 'hoy' && !CON_FECHA.has(intencion)) partes.push('no separé por la fecha que dijiste, es la situación de hoy');
  if (planDe(texto) && !CON_PLAN.has(intencion)) partes.push('incluye todos los planes');
  return partes.length ? ` Ojo: ${partes.join(', e ')}.` : '';
}

module.exports = { regla, avisos, codigosDe, lugarDe };
