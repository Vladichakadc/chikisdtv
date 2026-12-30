// Mensajes pegados tal como los escribe un cliente: con saludo, sin signos, con
// errores y a veces con varias cosas a la vez. Aquí se le quita lo que no pide
// nada y se reconoce lo que quiere. Tres salidas:
//   · cómo hacer algo en su equipo → los mismos pasos e imágenes de Fallas y
//     Soporte (COMO en client: pages/admin/fallas/nivel1.js)
//   · algo de su servicio (pago, deuda, vencimiento, retiro) → qué pide y qué sigue
//   · si no es claro → los temas más parecidos, para escoger con un toque
const { plano, palabras } = require('./texto');

// "Updates" como suena: yodates, apdeit, opdate, updeits, uptades
const UPDATE = /^y?[uoa](?:p|b)?(?:d(?:a|e|ei|ey|ai|ay)t|tad)(?:e|es|s)?$|^upgrades?$/;
const jerga = (w) => (UPDATE.test(w) ? 'actualizaciones' : null);

const TRATO = '(?:senor(?:a|ita)?|don|dona|vecin[oa]|veci|amig[oa]|parce|jefe|patron|profe|chiki)';
const SALUDO = new RegExp(`^(?:(?:hola+|holi|buen[oa]s?(?: (?:dias?|tardes?|noches?))?|buen dia|saludos|que (?:mas|tal)|como (?:esta|estas|le va|te va|vas|van|estan)|disculp\\w*|perdon\\w*|que pena(?: con (?:usted|vos|ud))?|una (?:pregunta|consulta)|oig[ae]n?|oye|mir[ae]n?(?: que)?|por favor|porfa\\w*|es que|le cuento que|${TRATO})[\\s,.:;!?¿¡]+)+`);
// "Buenas tardes, disculpe, ¿cómo le quito…?" pide lo que va después del saludo
function sinSaludo(texto) {
  const resto = texto.replace(SALUDO, '').trim();
  return palabras(resto).length >= 2 && !/^como (?:estas?|vas?|van|le va|te va)\b/.test(resto) ? resto : texto;
}

const EQUIPO = (t) => (/\bfire|\bstick\b/.test(t) ? 'fire' : /\b(tv ?box|box|android tv)\b/.test(t) ? 'box' : /\b(celular|tablet|computador)\b/.test(t) ? 'otro' : null);
const PREGUNTA = /\b(como|donde|en que parte|por donde|que hago para|pasos|quiero|necesito|quisiera|ayud\w*|se puede|puedo|(?:me |le )?(?:explica|ensena)\w*)\b/;

// [título de la guía, de qué habla, qué quiere hacer]. Va de lo más específico
// a lo más general; el título es el mismo de COMO en el navegador.
const COMO = [
  ['Quitar o activar las actualizaciones automáticas', /\bactuali(?:za(?:r|cion|ciones|d[oa]s?|n)?|zo|cen?)\b/, /\b(?:des)?(?:activ|habilit|conect)\w*|\b(?:quit|apag|parar|bloque|deten|fren|evit|cancel|prend|encend)\w*|\bautomatic\w*|\bno se actualice\b/],
  ['Buscar actualizaciones', /\bactuali(?:za(?:r|cion|ciones|d[oa]s?|n)?|zo|cen?)\b/, /./],
  ['Borrar la caché de la aplicación', /\b(?:cache|memoria|basura|temporales)\b/, /\b(?:borr|limpi|quit|elimin|vaci|liber)\w*/],
  ['Desinstalar una aplicación', /\b(?:aplicacion(?:es)?|app|apps|programas?|youtube|netflix)\b/, /\b(?:desinstal|borr|elimin)\w*|\bquit(?:o|a|ar|arle)\b/],
  ['Instalar una aplicación con Downloader', /\b(?:downloader|daunlo\w*|aplicacion(?:es)?|app|apps|programas?|flujo\w*|apk)\b/, /\b(?:re)?instal\w*|\bdescarg\w*|\bbaj(?:o|ar|arla|arlo)\b|\b(?:us|abr|funcion)\w*.*\bdownloader\b/],
  ['Conectar el equipo al wifi', /\b(?:wi-?fi|internet|red)\b/, /\b(?:cambi|conect|pon|configur)\w*/],
  ['Poner la hora correcta', /\b(?:hora|fecha|zona horaria)\b/, /\b(?:cambi|pon|arregl|correg|corrij|configur|ajust)\w*/],
  ['Reiniciar el equipo', /\b(?:fire|stick|box|equipo|aparato|router|modem)\w*/, /\b(?:reinici|resete)\w*/],
];
const APARATO = /\b(?:downloader|fire\w*|stick|box|tv|tele\w*|equipo|aparato|aplicacion|app|cache|wi-?fi|internet|control)\b/;
// Lo que se hace en el CRM también se pregunta con "cómo": eso lo explica guia.js
const DEL_CRM = /\b(?:client[ea]s?|planes?|precios?|pagos?|cuentas?|pantallas?|ventas?|gastos?|metas?|inventario|bajas?|deudas?|contrasena|clave|usuario|excel|pagina|crm|fallas?)\b/;

function comoDe(texto) {
  const t = plano(texto);
  if (DEL_CRM.test(t.replace(/\b(?:clave|contrasena) (?:del?|nueva del?) (?:wi-?fi|internet)\b/g, 'wifi'))) return null;
  // "me sale un error al instalar" es una falla, no una pregunta de cómo se hace
  if (/\b(?:error|pide|no (?:me |le |lo |se )?(?:deja|puede|pude))\b/.test(t)) return null;
  const pregunta = PREGUNTA.test(t), orden = /^(?:quit|desactiv|activ|apag|borr|limpi|desinstal|reinici|conect|busc)\w*/.test(t);
  if (!pregunta && !orden) return null;
  const hallado = COMO.find(([, de, hace]) => de.test(t) && hace.test(t));
  // Sin nombrar un equipo solo se entiende lo que no puede ser otra cosa
  if (!hallado || !(APARATO.test(t) || /\bactualizaciones\b/.test(t))) return null;
  return { como: hallado[0], equipo: EQUIPO(t), noCorren: /\bno (?:me |le |se )?(?:corre|baja|instala|descarga|hace|sirve|funciona|llega|entra|sale)n?\b/.test(t) };
}

const DE_COMO = {
  'Quitar o activar las actualizaciones automáticas': ({ equipo, noCorren }) => `${equipo === 'box' || equipo === 'otro' ? 'Se cambian en la Play Store.' : 'En el Fire TV se cambian en Configuración, Apps, Appstore: *Desactivado* las quita y *Activado* las pone.'} Eso vale para las aplicaciones de la tienda.${equipo === 'box' || equipo === 'otro' ? '' : ' Las del propio Fire TV se instalan solas y Amazon no da un botón para apagarlas.'}${noCorren ? ' Si no le corren, revisa que tenga internet y espacio libre, reinicia el equipo y búscalas a mano.' : ''}`.replace(/\*/g, ''),
  'Buscar actualizaciones': () => 'Se buscan a mano en los ajustes del equipo. Que no lo apague mientras se actualiza.',
  'Borrar la caché de la aplicación': () => 'No borra su cuenta. Que no toque Borrar datos, porque lo saca de la aplicación.',
  'Desinstalar una aplicación': () => 'Antes confirma cuál quiere quitar: si borra la de TV, hay que instalarla otra vez.',
  'Instalar una aplicación con Downloader': ({ equipo }) => `${equipo === 'otro' ? 'En un celular no hace falta Downloader: le envías el enlace.' : 'Envíale también el código: yo no lo tengo.'}${equipo === 'box' || equipo === 'otro' ? '' : ' Antes confirma el modelo: el Fire TV Stick 4K Select, el HD de 2026 y el 4K de 2026 no aceptan Downloader.'}`,
  'Conectar el equipo al wifi': () => 'Si cambió de internet o de clave del wifi, tiene que elegir la red nueva y escribir su clave.',
  'Poner la hora correcta': () => 'Con la hora mal, la guía sale vacía y FlujoTV puede dar el error 506.',
  'Reiniciar el equipo': () => 'Se hace quitándole la corriente un minuto. No borra nada.',
};

const LO_QUE_PIDE = [
  ['donde', /\b(?:a|en) (?:que|cual) (?:numero|cuenta|nequi|banco|daviplata|llave)\b.*\b(?:le |les )?(?:consign|pag|transfier|mand|gir|deposit|envi)(?:o|ar|arle|arles)\b|\b(?:a )?donde (?:le |les )?(?:consigno|pago|transfiero|deposito|giro|mando (?:la plata|el pago))\b/],
  ['pago', /\bya (?:le |les |te )?(?:consigne|transferi|pague|deposite|gire)\b|\bya (?:le |les |te )?(?:hice|mande|envie|realice|pase)\b.*\b(?:pago|consignacion|transferencia|plata|dinero|comprobante|giro|deposito|nequi)\b|\b(?:adjunto|envio|mando|ahi va|aqui (?:esta|va)) (?:el |mi )?(?:comprobante|soporte de pago|pago)\b/],
  ['deuda', /^\W*cuant[oa] (?:es lo que )?debo\W*$|\bcuant[oa] (?:es (?:que |lo que )?)?(?:le|les|te) (?:debo|estoy debiendo)\b|\bcuanto (?:me toca|tengo que|debo) (?:pagar|consignar|transferir)\w*/],
  ['vence', /\b(?:cuando|que dia|hasta cuando)\b.*\b(?:se )?me (?:vence|acaba|termina|toca|dura)\b|\bhasta (?:cuando|que dia) (?:tengo|voy|quedo|estoy)\b|\bcuando (?:tengo que|debo) (?:pagar|renovar)\b|\bcuant[oa]s? (?:dias )?me quedan?\b/],
  ['retiro', /\b(?:quiero|deseo|quisiera|voy a|vamos a) (?:cancelar|retirar|suspender|terminar|quitar|dejar) (?:el |mi |ese |este |con el )?(?:servicio|plan|suscripcion)\b|\bme (?:quiero|voy a) (?:retirar|salir)\b|\b(?:quiero|deseo|quisiera|voy a) (?:retirarme|salirme|cancelar|cancelarlo|dejarlo)\W*$|\b(?:ya )?no (?:quiero|voy a) (?:mas |a )?(?:seguir|continuar|renovar)\b|\bya no (?:quiero|voy a) (?:el |mi |mas )/],
  ['varios', /\b(?:puedo|se puede|podemos|sirve|funciona)\b.*\b(?:dos|2|tres|3|varios|otro) (?:tv|tele\w*|equipos?|celulares|aparatos)\b|\b(?:puedo|se puede|podemos|sirve)\b.*\b(?:ver|verlo|usar|usarlo|poner|ponerlo|instalar|instalarlo)\b.*\b(?:celular|tablet|computador|tele\w*)\b|\b(?:puedo|se puede|podemos|sirve|puede)\b.*\b(?:ver|verlo|usar|usarlo|poner|ponerlo)\b.*\b(?:cuarto|sala|habitacion|cocina|pieza|otra casa|otro lado|dos partes)\b/],
];
const LLAMADO = { donde: 'pregunta a dónde pagarte', pago: 'dice que ya pagó', deuda: 'pregunta cuánto debe', vence: 'pregunta cuándo vence', retiro: 'quiere retirarse', varios: 'pregunta si puede verlo en otro equipo' };
const QUE_SIGUE = {
  donde: 'Mándale tú el número: yo no doy números de cuenta.',
  pago: 'Pídele el comprobante si no lo mandó, revisa que el dinero haya entrado y regístralo tú en su página: yo no muevo pagos.',
  retiro: 'Pregúntale el motivo antes de darlo de baja: si es una falla o el precio, todavía se puede resolver.',
  varios: 'Depende de cuántas pantallas paga: cada equipo encendido a la vez ocupa una. Si quiere usar más, ofrécele otra pantalla.',
};
const IR = { pago: [['Abrir Pagos', '/admin/payments'], ['Renovar en el Planificador', '/admin/planificador']], retiro: [['Abrir Bajas', '/admin/bajas']], varios: [['Abrir Planes', '/admin/plans']] };

const pedidoDe = (texto) => { const t = plano(texto); return /\b(?:padres?|proveedor|mensaje|costos?|gastos?|impuestos?|creditos?|recarg\w*|vend\w*)\b|\b[a-z]\d{1,4}\b/.test(t) ? null : LO_QUE_PIDE.find(([, r]) => r.test(t))?.[0] || null; };

// `cliente`: la consulta que ya sabe cuánto debe y cuándo vence alguien
async function mensajeCliente(texto, ctx, cliente) {
  const que = pedidoDe(texto), entendi = `Entendí esto: el cliente ${LLAMADO[que]}.`, enlaces = (IR[que] || []).map(([x, a]) => ({ texto: x, a }));
  if (ctx.clienteId || ctx.nombre?.length) {
    const r = await cliente(texto, { ...ctx, aspecto: que === 'vence' ? 'vence' : que === 'deuda' || que === 'pago' ? 'deuda' : undefined });
    return { ...r, texto: [entendi, QUE_SIGUE[que], r.texto].filter(Boolean).join(' '), enlaces: [...enlaces, ...(r.enlaces || [])] };
  }
  return { texto: [entendi, QUE_SIGUE[que], 'Si me escribes su nombre, te digo cuánto debe y cuándo vence.'].filter(Boolean).join(' '), enlaces };
}

function comoEnEquipo(texto) {
  const c = comoDe(texto), otra = { 'Quitar o activar las actualizaciones automáticas': '¿Cómo busco actualizaciones en el Fire TV?', 'Buscar actualizaciones': '¿Cómo quito las actualizaciones automáticas del Fire TV?' }[c.como];
  return {
    texto: `Entendí esto: quiere saber cómo ${c.como[0].toLowerCase()}${c.como.slice(1)}. ${DE_COMO[c.como](c)}`,
    soporte: { tipo: c.como, como: true, equipo: c.equipo, deCuenta: false, cliente: null },
    sugerencias: [...(otra ? [otra] : []), ...(c.noCorren ? ['El Fire TV está lento o sin espacio'] : [])],
  };
}

// Cuando no es claro: de qué habla, por las palabras sueltas que sí se conocen
const PISTAS = [
  [/\bactualiza\w*|\bversion\b/, ['¿Cómo quito las actualizaciones automáticas del Fire TV?', '¿Cómo busco actualizaciones en el Fire TV?', 'La aplicación pide actualizar']],
  [/\bcontrol\b|\bmando\b|\bpilas?\b/, ['Fire TV: el control no responde', 'TV Box: el control no responde']],
  [/\bwi-?fi\b|\binternet\b|\brouter\b|\bmodem\b/, ['El equipo no conecta al wifi', 'Internet lento o inestable']],
  [/\bcanal(?:es)?\b|\bpartidos?\b|\bfutbol\b|\bnoticias\b/, ['Faltan canales', 'Sin señal']],
  [/\bpeliculas?\b|\bseries?\b|\bnovelas?\b/, ['Películas o series no abren', 'Audio o subtítulos en otro idioma']],
  [/\bvoz\b|\baudio\b|\bsonido\b|\bvolumen\b|\bsuena\b/, ['Sin sonido', 'Sonido desfasado de la imagen']],
  [/\bimagen\b|\bpantalla\b|\bse ve\b/, ['Imagen borrosa o pixelada', 'Pantalla negra', 'Se congela']],
  [/\bclave\b|\bcontrasena\b|\bentrar\b|\bingresar\b|\bcodigo\b/, ['Clave o acceso', 'Fire TV: pide cuenta de Amazon']],
  [/\bdownloader\b/, ['¿Cómo instalo una aplicación con Downloader?', 'Downloader: el código no abre o no descarga', 'Downloader: dice aplicación no instalada', 'Downloader: sin permiso para instalar']],
  [/\binstal\w*|\bdescarg\w*/, ['¿Cómo instalo una aplicación con Downloader?', 'Error al instalar o actualizar la aplicación', 'Fire TV: no deja instalar aplicaciones']],
  [/\baplicacion\b|\bprograma\b|\bflujo\w*/, ['La aplicación no abre', 'La aplicación se cierra sola']],
  [/\bfire\w*|\bstick\b/, ['Fire TV: no enciende o se queda en el logo', 'Fire TV: lento o sin espacio', 'Fire TV: el televisor no lo detecta']],
  [/\bbox\b/, ['TV Box: no enciende o se queda en el logo', 'TV Box: lento o sin espacio']],
  [/\btele\w*|\btv\b/, ['Sin señal', 'Pantalla negra']],
];
function cercanos(texto) {
  const t = plano(texto);
  return [...new Set(PISTAS.filter(([r]) => r.test(t)).flatMap(([, l]) => l))].slice(0, 4);
}

module.exports = { COMO, cercanos, comoDe, comoEnEquipo, jerga, mensajeCliente, pedidoDe, sinSaludo };
