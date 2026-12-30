// Lo que cuenta un cliente, en sus palabras, → tipo de falla del catálogo de
// Fallas y Soporte. Va de lo más específico a lo más general.
const { tipoFallaDe } = require('./entidades');
const { TIPOS_FALLA } = require('../utils/catalogoFallas');
const { plano } = require('./texto');

const APP = '(?:app|aplicacion|programa|flujo ?tv|flujo)', NO = 'no (?:le |les |me |se |lo |la )*';
const re = (t) => new RegExp(t.replace(/APP/g, APP).replace(/NO_/g, NO));
// Del equipo: sin saber cuál es, se pregunta entre Fire TV y TV Box
const DE_EQUIPO = [
  ['no enciende o se queda en el logo', re('NO_(?:enciende|prende|arranca)|\\b(?:en|el) (?:puro )?logo\\b|\\blogotipo\\b')],
  ['el televisor no lo detecta', re('\\bsin senal\\b.*\\bhdmi\\b|\\b(?:tv|tele|televisor|televisi[o]n) (?:ya )?NO_(?:detecta|reconoce|lee)|\\bhdmi\\b|\\bdice sin entrada\\b')],
  ['el control no responde', re('\\b(?:control|mando)\\b.*(?:\\bno\\b|\\bdan[oa]|\\bmal\\b|\\bpila|\\bdesconect|\\bfall|\\bdesconfigur|\\bdesemparej|\\bdesvincul|\\bdesincroni[sz]|\\bperdio (?:la )?(?:conexion|senal|vinculo))|\\b(?:se (?:me |le )?)?(?:desconfiguro|desconecto|desemparejo|desvinculo|desincronizo|bloqueo|dano)\\b.*\\b(?:control|mando)\\b|\\b(?:emparej|empareg|vincul|sincroni[sz]|configur)\\w*\\b.*\\b(?:control|mando)\\b|\\bno\\b.*\\b(?:control|mando)\\b')],
  ['se reinicia o se calienta', re('\\bse (?:le |me )?(?:reinicia|apaga|prende y se apaga|calienta|recalienta)|\\bcaliente\\b')],
  ['lento o sin espacio', re('\\b(?:equipo|fire|stick|box|aparato|tv)\\b.*\\b(?:lent[oa]|pesad[oa])\\b|\\b(?:lent[oa]|pesad[oa])\\b.*\\b(?:equipo|fire|stick|box|aparato)\\b|\\bsin (?:espacio|memoria|almacenamiento)\\b|\\b(?:memoria|almacenamiento|espacio) (?:llen[oa]|insuficiente)\\b')],
];
const SINTOMAS = [
  ['Límite de dispositivos', re('\\blimite de\\b|\\b(?:demasiados|muchos|maximo de) (?:dispositivos|equipos|pantallas)\\b|\\bya (?:esta|hay) (?:en uso|otro)|\\botro dispositivo\\b|\\b(?:usando|viendo|abiert[oa]|conectad[oa])\\b.*\\b(?:en )?otr[oa] (?:lado|parte|sitio|lugar|equipo|casa|tele\\w*|persona)\\b')],
  // "¿Ana sale vencida?" pregunta por su plan: hace falta que lo diga la aplicación
  ['Aparece vencida estando al día', re('\\b(?:le|les|me|nos) (?:aparece|sale|dice|marca|muestra)\\b.*\\b(?:vencid[oa]|expirad[oa]|caducad[oa]|expiro)\\b|\\b(?:vencid[oa]|expirad[oa]|vencio|caduco)\\b.*\\b(?:al dia|ya pag(?:o|ue)|(?:pero|y|si) (?:yo )?(?:ya )?pague)\\b')],
  ['Cuenta bloqueada', re('\\bcuenta\\b.*\\b(?:bloquead|suspendid|inhabilitad|desactivad)')],
  ['La aplicación pide actualizar', re('\\b(?:pide|dice)\\b(?!.*\\b(?:error|no)\\b.*\\bactualiz).*\\bactualiz')],
  ['Error al instalar o actualizar la aplicación', re('(?:\\berror\\b|\\bno\\b).*\\b(?:instal|actualiz)')],
  ['La aplicación pide actualizar', re('\\b(?:pide|sale|dice|aparece|quiere)\\b.*\\bactualiz')],
  ['La aplicación ya no aparece', re('APP.*(?:desaparec|ya no (?:le |me )?(?:aparece|esta|sale|la ve)|se (?:le )?borro)|\\b(?:desaparecio|se (?:le )?borro)\\b.*APP')],
  ['La aplicación se cierra sola', re('APP.*\\bse (?:le |me )?(?:cierra|sale)\\b|\\bse (?:le |me )?(?:cierra|sale) (?:sola|solo|la APP|de la APP)')],
  ['Pide iniciar sesión de nuevo', re('\\binici(?:ar|e|o) (?:de )?sesion\\b|\\b(?:cerro|cierra|pide) (?:la )?sesion\\b|\\b(?:lo|la|me) saca de la (?:cuenta|APP)')],
  ['Clave o acceso', re('\\b(?:clave|contrasena|usuario|datos)\\b.*(?:\\bmal\\b|incorrect|invalid|NO_(?:sirve|funciona|acepta|recibe|coge|entra))|\\bno (?:puede|pueden|lo deja|la deja|le deja|deja|logra) (?:entrar|ingresar|acceder)')],
  ['La aplicación no abre', re('APP\\b.*NO_(?:abre|entra|inicia|carga|funciona|sirve)|NO_(?:quiere |da )?(?:abrir|abre|entrar|entra|cargar|carga|iniciar|inicia|coger|coge|cojer|da) (?:a )?(?:la |el )?APP')],
  ['Sonido desfasado de la imagen', re('\\bdesfasad|\\b(?:sonido|audio|voz|voces)\\b.*(?:adelantad|atrasad|no coincid|no cuadra|descuadrad|despues|antes)')],
  ['Sin sonido', re('\\bsin (?:sonido|audio|volumen)\\b|NO_(?:oye|escucha|suena|tiene (?:sonido|audio))|\\bse (?:le |me )?(?:va|fue|pierde) (?:el )?(?:audio|sonido)|\\bmud[oa]\\b')],
  ['Audio o subtítulos en otro idioma', re('\\botro idioma\\b|\\ben (?:ingles|portugues|otro lenguaje|otro idioma)\\b|\\bsubtitul|\\bidioma\\b')],
  ['Guía de programación vacía', re('\\b(?:guia|programacion|parrilla)\\b.*(?:vaci|\\bno\\b|\\bmal\\b)|\\bno\\b.*\\b(?:guia de|programacion)\\b')],
  ['Películas o series no abren', re('\\b(?:peliculas?|series?|novelas?)\\b.*\\bno\\b|\\bno\\b.*\\b(?:peliculas?|series?|novelas?)\\b')],
  ['Pantalla negra', re('\\b(?:oye|escucha|suena)\\b.*\\bno se ve\\b|\\bno se ve\\b.*\\b(?:oye|escucha|suena)\\b|\\bpantalla (?:se (?:le )?(?:pone|queda) )?(?:en )?(?:negr[oa]|oscura|azul|blanca)|\\b(?:todo|se ve|queda|quedo|pone|puso) (?:en )?negr[oa]\\b')],
  ['Imagen borrosa o pixelada', re('\\bborros|\\bpixel|\\bcuadritos\\b|\\bmala (?:calidad|imagen)\\b|\\b(?:imagen|se (?:le )?ve) (?:muy )?(?:mal|fe[oa]|opac[oa])\\b')],
  ['El equipo no conecta al wifi', re('\\bcambi\\w* (?:de |el )?(?:internet|router|modem|operador)\\b.*\\bno\\b|\\bno\\b.*\\bwi-?fi\\b|\\bwi-?fi\\b.*\\bno\\b')],
  ['Internet lento o inestable', re('\\binternet\\b.*(?:lent|mal[oa]?\\b|inestable|se (?:le )?(?:cae|va))|\\bwi-?fi\\b.*lent')],
  ['Solo falla con un operador de internet', re('\\b(?:solo|con|tiene)\\b.*\\b(?:claro|movistar|tigo|etb|wom|operador)\\b.*(?:\\bno\\b|\\bfalla|bloque)|\\bfalla\\w* (?:solo )?con (?:claro|movistar|tigo|etb|wom|el operador)')],
  ['Se congela', re('APP.*\\b(?:lent[oa]|pesad[oa])\\b|\\bse (?:le |les |me |nos )?(?:queda (?:muy )?)?(?:congel|peg|trab|detien|paus|cort|traba|frena|cuelga)|\\bse (?:le |me |nos )?(?:ve|queda) (?:muy |todo )?cortad|\\bcongelad|\\bpegad[oa]\\b|\\bentrecortad|\\bbuffer|\\bcargando\\b|\\bdando vueltas\\b|\\bse (?:le )?va y (?:viene|vuelve)\\b')],
  ['Faltan canales', re('NO_(?:entran?|salen?|cargan?|abren?|aparecen?) (?:los |el |ningun )?partidos?\\b|\\bfaltan?\\b.*\\bcanal|\\bno (?:le |les |me |nos )?(?:aparecen?|salen?|coge|entra|carga|da) (?:el |el canal |los )?(?:win|espn|fox|caracol|rcn|dsports|tnt|hbo)\\b|\\bno (?:le |les |me )?(?:aparecen?|salen?|tiene|estan?) (?:el |los |un |unos |algunos |varios )?canal(?:es)? (?:de |del |win|espn|fox|caracol|rcn|dsports)|\\b(?:un|algunos|varios|unos|el) canal(?:es)?\\b.*\\bno\\b|\\bcanales de(?:l| la| los)? [a-z]+ no\\b')],
  ['Sin señal', re('\\bsin (?:senal|servicio|imagen)\\b|NO_(?:tiene|hay|llega|sale|da|coge|carga|cargan|abren?|entran?|salen?|ven?|funcionan?) (?:la |los |ningun |el |nada de )*(?:senal|servicio|imagen|canal(?:es)?|television|tele|tv)\\b|\\bse (?:le |me |nos )?(?:cayo|fue|cae|va) (?:la |el )?(?:senal|servicio|imagen|television|tv)\\b|\\bno (?:puede|puedo|pueden|podemos) ver(?: nada)?\\b|\\bno (?:le )?(?:funciona|sirve) nada\\b')],
];
const DE_FIRE = [
  ['Fire TV: bloquea la aplicación', re('\\bbloque\\w*\\b.*(?:APP|\\bamazon\\b)|(?:\\bamazon\\b|APP).*\\bbloque')],
  ['Fire TV: pide cuenta de Amazon', re('\\b(?:cuenta|clave|registr\\w*|codigo)\\b.*\\bamazon\\b|\\bamazon\\b.*\\b(?:cuenta|clave|registr\\w*|codigo)\\b')],
];

// Al instalar con Downloader. Los avisos del equipo se reconocen aunque no lo nombre
const DE_DOWNLOADER = [
  ['Downloader: error al analizar el paquete', /\banaliz\w* (?:el |del )?paquete|\bpaquete\b.*\b(?:analiz\w*|danad\w*|invalid\w*)|\bparsing\b/],
  ['Downloader: dice aplicación no instalada', /\b(?:aplicacion|app) no (?:se )?instalad[oa]\b|\bapp not installed\b|\bno se instalo la (?:app|aplicacion)\b/],
];
const CON_DOWNLOADER = [
  ['Downloader: sin permiso para instalar', /\bpermis\w*|\bdesconocid\w*|\bdesarrollador\w*|\bactivar\w*/],
  ['Downloader: el código no abre o no descarga', /\bcodigo\b|\bno\b.*\b(?:descarg|baj|abre|carg)\w*|\b404\b|\benlace\b|\blink\b/],
  ['Downloader: no aparece en la tienda', /\bno\b.*\b(?:aparece|sale|esta|encuentr\w*|hay|existe|tiene)\b/],
  ['Downloader: dice aplicación no instalada', /\bno\b.*\binstal/],
];

// Una pregunta sobre cifras o listas no describe una falla
const NO_ES_REPORTE = /\b(cuant[oa]s?|quien(es)?|lista|vend\w*|precio|inventario|bodega|cuesta|vale|negocio|ventas?|promedio|ciudad|deben?)\b/;

// { tipo, equipo, opciones }: `opciones` cuando falta saber en qué equipo es
function reconocer(texto) {
  const t = plano(texto);
  const equipo = /\bfire|\bstick\b/.test(t) ? 'fire' : /\bbox\b/.test(t) ? 'box' : /\b(celular|tablet|smart ?tv|computador)\b/.test(t) ? 'otro' : null;
  const escrito = /\berror\D{0,12}\d{3}\b|\btime ?out\b/.test(t) ? tipoFallaDe(t) : TIPOS_FALLA.filter(x => t.includes(plano(x))).sort((a, b) => b.length - a.length)[0];
  // "sin señal" junto a HDMI es del televisor, no del servicio
  if (escrito && escrito !== 'Otra' && !(escrito === 'Sin señal' && /\bhdmi\b/.test(t))) return { tipo: escrito, equipo };
  const deInstalar = DE_DOWNLOADER.find(([, r]) => r.test(t)) || (/\bdownloader\b/.test(t) && CON_DOWNLOADER.find(([, r]) => r.test(t)));
  if (deInstalar) return { tipo: deInstalar[0], equipo };
  if (NO_ES_REPORTE.test(t)) return { tipo: null, equipo };
  const fire = DE_FIRE.find(([, r]) => r.test(t));
  if (fire) return { tipo: fire[0], equipo: 'fire' };
  if (equipo === 'fire' && /\bno\b.*\binstal/.test(t)) return { tipo: 'Fire TV: no deja instalar aplicaciones', equipo };
  if (/\b(hora|fecha)\b.*\b(mal[oa]?|desconfigur\w*|cambia\w*|equivocada|atrasada|adelantada)\b/.test(t) && equipo !== 'fire') return { tipo: 'TV Box: fecha y hora mal', equipo };
  if (/\bandroid\b.*\b(viej\w*|version|desactualizad\w*|compatible|antigu\w*)\b/.test(t)) return { tipo: 'Android desactualizado o no compatible', equipo };
  const aparato = equipo !== 'otro' && DE_EQUIPO.find(([n, r]) => r.test(t) && !(n.startsWith('lento') && /\binternet\b|\bwi-?fi\b/.test(t)));
  if (aparato) {
    if (equipo === 'fire' || equipo === 'box') return { tipo: `${equipo === 'fire' ? 'Fire TV' : 'TV Box'}: ${aparato[0]}`, equipo };
    return { tipo: null, equipo, opciones: [`Fire TV: ${aparato[0]}`, `TV Box: ${aparato[0]}`] };
  }
  return { tipo: SINTOMAS.find(([, r]) => r.test(t))?.[0] || tipoFallaDe(t), equipo };
}

module.exports = { reconocer };
