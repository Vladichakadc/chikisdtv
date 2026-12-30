// Expresiones de todos los días → las palabras que ya entienden las reglas y el
// motor. Se aplica una vez, después de corregir lo escrito (lenguaje.js), así una
// expresión nueva sirve en todo Chiki. Solo frases completas, nunca una palabra
// suelta: podría ser el apellido de alguien o lo que cuenta un cliente.
const QUIEN = '(quien|quienes|que clientes|cuales clientes|cuantos|cuantos clientes)';
const PLAN = '(?:plan )?(mensual|trimestral|semestral|anual)';
const re = (t) => new RegExp(t.replace(/QUIEN/g, QUIEN).replace(/PLAN/g, PLAN), 'g');
const FRASES = [
  [re('\\bcuanta clientes\\b'), 'cuantos clientes'], [re('\\bclientes nueva\\b'), 'clientes nuevos'], // "cuánta gente", ya corregida
  // Deudas
  [re('\\bQUIEN (?:todavia |aun |ya )?me (?:tienen?|guardan?) (?:la |mi |una )?plata\\b'), '$1 me debe'],
  [re('\\bQUIEN (?:todavia |aun )?(?:esta|estan|anda|andan) debiendo(?:me)?\\b'), '$1 me debe'],
  // Pagos
  [re('\\bQUIEN (?:ya )?(?:me |nos )?(?:consigno|consignaron|transfirio|transfirieron|deposito|depositaron|giro|giraron|abono|abonaron)\\b'), '$1 pago'],
  [re('\\bQUIEN (?:ya )?(?:me |nos )?(?:mando|mandaron|envio|enviaron|hizo|hicieron|paso|pasaron) (?:el |la |un |una )?(?:pago|consignacion|transferencia|plata|giro|deposito)\\b'), '$1 pago'],
  // Vencimientos
  [re('\\bse (?:le|les|me) (?:cumple|corta|cumplen|cortan) (?:el |la )?(?:servicio|plan|mes|suscripcion)\\b'), 'vencen'],
  [re('\\bQUIEN (?:todavia |aun )?(?:siguen?|estan?|quedaron) sin (?:pagar|renovar)\\b'), '$1 no han renovado'],
  [re('\\bhasta cuando (?:tiene|va|le dura|le llega|esta pag[oa])\\b(?: (?:el |su )?(?:servicio|plan))?'), 'cuando vence'],
  // Ventas y dinero
  [re('\\b(?:que tanto|cuanto llevo|cuanto he) (?:he |hemos |llevo )?(?:vendido|facturado|hecho)\\b'), 'cuanto he vendido'],
  [re('\\bcomo (?:me|nos) fue (?=en (?!que)|el mes|la semana|ayer|hoy|esta semana|este mes)'), 'cuanto vendi '],
  [re('\\bcuant[oa](?: plata)? (?:me |nos )?(?:vendo|gano|entra|ingresa|facturo|hago|recibo) (?:(en|al) (?:un |el )?(?:mes|dia|semana) )?(?:mas o menos|normalmente|por lo general|generalmente|aproximadamente|aprox)\\b'), 'cuanto vendo en promedio'],
  [re('\\b(?:alcanza|alcanzar|alcanzara|alcance) (?:me )?(?:la plata |el saldo |lo que tengo )?(?:para|pa) (?:recargar|(?:la|las|hacer las|la proxima|las proximas) recargas?|pagarle? al proveedor|comprar (?:los )?creditos)\\b'), 'alcanza la caja'],
  // Recargas
  [re('\\bcuando (?:me |nos |le )?(?:toca|tocaria|debo|tengo que|hay que|va a tocar) (?:volver a )?(?:recargar|comprar creditos|hacer (?:la |otra |una )?recarga)\\b(?!.*\\b(?:cuenta|m\\d))'), 'cuando tengo que comprar creditos'],
  // Pantallas libres
  [re('\\b(?:a )?donde (?:puedo |podria |le |lo |la )?(?:meto|pongo|ubico|acomodo|coloco|cabe|meter|poner|ubicar|acomodar|colocar|meterl[oa]|ubicarl[oa]) (?:a )?(?:un |una |otro |otra |mas |al |este |esta )?(?:clientes?|persona)(?: nuev[oa]| mas)?\\b'), 'en que cuenta cabe otro cliente'],
  [re('\\b(que|cual|cuales) cuentas? (?:tienen?|le queda|les queda|quedan? con|estan? con|hay con) (?:todavia |aun |algun |algunos )?(?:puestos?|cupos?|espacios?|campos?|lugar|lugares|huecos?|sitio)\\b(?: libres?| disponibles?)?'), 'que cuentas tienen espacio'],
  [re('\\b(?:tengo|hay|me quedan?|quedan?) (?:algun |algunos |mas )?(?:huecos?|puestos?)\\b(?: libres?| disponibles?)?'), 'hay cupo'],
  // Fallas
  [re('^(?:y )?(?:que|cuales) (?:cosas? )?(?:esta|estan|anda|andan|sigue|siguen) (?:fallando|caid[oa]s?|danad[oa]s?)(?: (?:ahora|ahorita|hoy|en este momento))?(?=[?.! ]*$)'), 'que fallas hay'],
  [re('\\b(?:me |nos )?(?:dan?|ponen?|causan?|traen?) mas (?:lata|guerra|lidia|problemas?|trabajo|dolor(?:es)? de cabeza)\\b|\\b(?:me |nos )?molestan? mas\\b'), 'falla mas'],
  // Planes
  [re('\\ba (?:como|cuanto) (?:esta|tengo|tienes|tenemos|sale|vendo|vendemos|dejo|damos) (?:el |los )?PLAN\\b'), 'cuanto vale el plan $1'],
  [re('^(?:y )?(?:que|cuales) planes (?:son los que )?(?:manejo|manejamos|ofrezco|ofrecemos|vendo|vendemos|tengo|tenemos|existen|doy|damos)(?=[?.! ]*$)'), 'que planes hay'],
  // El negocio
  [re('^(?:y )?(?:que (?:ha pasado|paso|ha habido|hubo)|que me perdi|que me he perdido)(?: (?:estos dias|ultimamente|en estos dias|esta semana|en la semana|hoy|mientras no estaba))?(?=[?.! ]*$)'), 'que hay de nuevo'],
  [re('\\b(?:quien|quienes|que clientes|cuantos clientes|cuantos|clientes)(?: que)? (?:estan?|van?|siguen?) al dia\\b'), 'cuantos clientes activos hay'],
];
const coloquial = (texto) => FRASES.reduce((t, [de, a]) => t.replace(de, a), texto);

module.exports = { FRASES, coloquial };
