// Motor que entiende la pregunta. Usa NLP.js (AXA, licencia MIT): corre dentro
// de este mismo servidor, sin claves, sin costo por mensaje y sin enviar datos
// de clientes a nadie. Si no está instalado, falla o duda, responde el motor de
// respaldo de este archivo; el CRM nunca depende del asistente para arrancar.
const { INTENCIONES } = require('./intenciones');
const { corregir } = require('./lenguaje');
const { MESES, plano, palabras } = require('./texto');
const { verboDe } = require('./verbos');

const CONFIANZA_RESPALDO = 0.5; // el respaldo solo
// Los dos motores juntos. Calibrado con tests/puntajePreguntas.js: si se cambian,
// se vuelve a medir con tests/puntaje.test.js.
const PESO_NLP = 0.3;    // cuánto vale NLP.js; el resto, el propio
const CONFIANZA = 0.5;   // con menos, es mejor preguntar
const VENTAJA = 0.1;     // sobre el segundo tema
const RESTA_AJENA = 0.16; // por cada palabra que no conoce

// Distintas maneras de decir lo mismo. Se aplica a las frases que enseñan y a la
// pregunta, así una palabra nueva sirve en todas las intenciones a la vez.
const SINONIMOS = [
  [/\bsuscripciones\b/g, 'pantallas'], [/\bpor que\b/g, 'motivo'], [/\b(ya )?(se )?(caducaron|expiraron)\b/g, 'vencidas'],
  // "se fue Ana" es una baja; "se fue la señal", una falla
  [/\bse (?:me |nos )?(fue|fueron|van|vayan|vaya|ha ido|han ido)\b(?! (la|el) (senal|imagen|sonido|audio|internet|luz))/g, 'cancelo'],
  [/\b(que|quien|quienes) (me|nos) deben?\b|\bquien(es)? (es el que |son los que )?(mas )?deben?\b/g, 'deudores'], [/\b(adeuda\w*|endeudad\w*|deudor\w*|moros\w*|en mora)\b/g, 'deudores'], [/\bfiad[oa]s?\b/g, 'deudores'],
  // Verbos que en el chat quieren decir lo mismo
  [/\b(comienz\w*|arranc\w*|inici[oa])\b/g, 'empiezo'], [/\b(cay(eron|o)|disminuy\w*|redujeron|decay\w*|se cayeron)\b/g, 'bajaron'], [/\b(crecieron|crecio|aumentaron|aumento)\b/g, 'subieron'],
  [/\b(produje|produjimos|recaud\w*|ingrese|cobre|cobramos)\b/g, 'vendi'], [/\b(se )?sale mas\b|\b(sacan|escogen|eligen|piden|llevan|toman) mas\b/g, 'vende mas'],
  [/\b(valios\w*|rentables?|premium|vip)\b/g, 'mejores'], [/\b(consign\w*|transfir\w*|depositaron)\b/g, 'entro'], [/\b(aconsej\w*|recomendacion\w*|sugerencias?|sugier\w*|consejos)\b/g, 'consejo'],
  [/\b(todos|todo el mundo) (me )?(pagan|pagaran|renovaran|pagara)\b/g, 'todos renuevan'], [/\b(tengo|hay|queda|quedan) (campo|lugar|sitio|puesto|puestos|donde)\b/g, 'hay cupo libres'],
  [/\b(recibir|aceptar|atender|agregar|sumar|vender\w*) (a )?(un |otro |otros |mas )?clientes?( nuevos?| mas)?\b/g, 'ubicar cliente nuevo'], [/\b(tv ?box|android tv|aparatos?|dispositivos?)\b/g, 'equipos'],
  [/\b(que tal|como) (va|esta|anda|marcha|sigue|pinta|se ve) (el negocio|la empresa|todo|esto|la cosa)\b/g, 'como va el negocio'],
  [/\bclientes (manejo|atiendo|llevo|administro|manejamos)\b/g, 'clientes tengo'],
  [/\b(cuantos|numero de|cantidad de|total de) clientes( activos)?( (tengo|hay|son|tenemos))?( en total| hoy| ahora)?$/g, 'totalclientes'],
  [/\b(caduc|expir)\w*/g, 'vencen'], [/\b(fire ?stick|stick|firetv)\b/g, 'fire tv'], [/\b(metodos?|formas?|canal|canales) de pago\b/g, 'medios de pago'],
  [/\b(popular|apetecido|pedido|preferido)\b/g, 'vendido'], [/\b(flojo|bajito|malo|mas bajo)\b/g, 'peor'], [/\bmas (bueno|alto)\b/g, 'mejor'], [/\bfieles\b/g, 'mejores'],
  [/\b(sin usar|sin ocupar|sin cliente|desocupad[oa]s?|vaci[oa]s?|disponibles? para clientes?)\b/g, 'libres'], [/\b(poner|meter|meto|ubicar|ubico|acomodar) (a )?(un |otro |mas |una )?(clientes?|persona)( nuevo)?\b/g, 'ubicar cliente nuevo'],
  [/\b(prioridad|prioritario|urgencia)\b/g, 'urgente'], [/\b(danos?|averias?|inconvenientes?)\b/g, 'fallas'], [/\bsin renovar\b/g, 'no han renovado'],
  [/\b(me toca|tengo que|debo|hay que) (hacer|realizar)\b/g, 'tengo que hacer hoy'], [/\b(vendimos|vendio|vendieron|hicimos|vendido)\b(?! mas)/g, 'vendi'], [/\b(entraron|llegaron|ingresaron) (este mes|hoy|ayer|esta semana)\b/g, 'nuevos $2'],
  [/\bganar mas\b/g, 'vender mas'], [/\bcomo negocio\b/g, 'negocio'], [/\b(nos|me) (esta yendo|va|fue)\b/g, 'va el negocio'], [/\b(cargando|pegad[oa]|trabad[oa]|congelad[oa])\b/g, 'congela'], [/\b(mensuales|semestrales|anuales|semestral|mensual|anual)\b/g, 'plan $1'],
  [/\b(cancelan|cancelaron|retiraron|retiran|abandonan|perdimos|perdieron)\b/g, 'cancelo clientes'],
];
// Sin signos: "¿cuántos clientes tengo?" y "cuantos clientes tengo" son lo mismo
const conSinonimos = (t) => SINONIMOS.reduce((x, [de, a]) => x.replace(de, a), plano(t).replace(/[^a-z0-9ñ -]+/g, ' ').replace(/\s+/g, ' ').trim());
// Lo que se le enseña pasa por lo mismo que la pregunta: "dinero" y "plata" son una sola
const ENSENADAS = Object.entries(INTENCIONES).map(([i, frases]) => [i, frases.map(f => corregir(f))]);
const raiz = (w) => verboDe(w) || (/\d/.test(w) || w.length < 4 ? w : w.replace(/(es|[oa]s?|s)$/, '').slice(0, 5));

// ── Respaldo: parecido de cada frase con la pregunta (coseno con pesos: una
// palabra que está en todas las intenciones pesa poco) ──────────────────────
// "que", "hay" o "este" están en cualquier pregunta: solo cuentan si no hay más
const VACIAS = new Set('que quien quienes cual cuales como cuanto cuanta cuantos cuantas hay tengo tiene tienen a al el la los las un una de del en este esta estan estoy hubo soy nos ya cada tanto cosa algo va van fue ser hacer hago puedo se me mi mis he ha han lo le les es son por para con dame dime muestra muestrame y o si mucho mucha muchos muchas todo toda todos todas casi alguien algo alguno alguna algunos tan poco otro otra'.split(' '));
const vector = (frase) => {
  // "marzo" vale como "mes": cuál es lo lee entidades.js
  const ws = palabras(conSinonimos(frase)).map(w => (MESES.includes(w) ? 'mes' : w)), utiles = ws.filter(w => !VACIAS.has(w));
  return [...new Set((utiles.length ? utiles : ws).map(raiz))];
};
const FRASES = ENSENADAS.flatMap(([intencion, frases]) => frases.map(f => ({ intencion, raices: vector(f) })));
// Una frase que ya se le enseñó tal cual no necesita parecido
const SABIDAS = new Map();
for (const [intencion, frases] of ENSENADAS) for (const f of frases) SABIDAS.set(conSinonimos(f), intencion);
const enCuantas = new Map();
for (const frases of ENSENADAS.map(([, f]) => f)) {
  for (const r of new Set(frases.flatMap(vector))) enCuantas.set(r, (enCuantas.get(r) || 0) + 1);
}
const TOTAL = Object.keys(INTENCIONES).length;
const peso = (r) => Math.log(1 + TOTAL / enCuantas.get(r)) ** 2;
const AJENA = 6;
const norma = (rs) => Math.sqrt(rs.reduce((s, r) => s + peso(r) ** 2, 0));

function clasificarRespaldo(texto) {
  // Lo que no conoce resta un poco: "¿quién ganó el partido?" no es una venta
  const todas = vector(texto), suyas = todas.filter(r => enCuantas.has(r));
  if (!suyas.length) return { intencion: null, confianza: 0, motor: 'respaldo', parecidas: [] };
  const n = Math.hypot(norma(suyas), AJENA * Math.sqrt(todas.length - suyas.length));
  const mejores = new Map(), apoyo = new Map();
  for (const f of FRASES) {
    const comunes = f.raices.filter(r => suyas.includes(r));
    const confianza = comunes.reduce((s, r) => s + peso(r) ** 2, 0) / (n * norma(f.raices));
    if (confianza > (mejores.get(f.intencion) || 0)) { mejores.set(f.intencion, confianza); apoyo.set(f.intencion, comunes.length); }
  }
  const orden = [...mejores].sort((a, b) => b[1] - a[1]), [intencion, confianza] = orden[0] || [null, 0];
  const ajenas = todas.length - suyas.length;
  return { ajenas, comunes: apoyo.get(intencion) || 0, conocidas: suyas.length, intencion: confianza >= CONFIANZA_RESPALDO ? intencion : null, confianza, motor: 'respaldo', orden: orden.slice(0, 4), parecidas: orden.slice(0, 3).filter(([, c]) => c >= 0.25).map(([i]) => i) };
}

// ── NLP.js ──────────────────────────────────────────────────────────────────
let nlp = null, preparando = null;

function preparar() {
  preparando ??= (async () => {
    try {
      const { containerBootstrap } = require('@nlpjs/core');
      const { Nlp } = require('@nlpjs/nlp');
      const { LangEs } = require('@nlpjs/lang-es');
      const contenedor = await containerBootstrap();
      contenedor.use(LangEs);
      // autoSave: no escribe el modelo en disco · log: sin una línea por vuelta
      const motor = new Nlp({ autoSave: false, nlu: { log: false } }, contenedor);
      motor.addLanguage('es');
      for (const [intencion, frases] of ENSENADAS) frases.forEach(f => motor.addDocument('es', conSinonimos(f), intencion));
      await motor.train();
      nlp = motor;
    } catch (e) {
      console.warn(`[ASISTENTE] NLP.js no disponible, se usa el motor de respaldo: ${e.message}`);
    }
    return !!nlp;
  })();
  return preparando;
}

// Los dos motores se contrastan. NLP.js da seguridades altas también a lo que no
// conoce, así que por sí solo no basta: si juntos no están seguros, es mejor
// preguntar que contestar otra cosa.
async function clasificar(texto) {
  const sabida = SABIDAS.get(conSinonimos(texto));
  if (sabida) return { intencion: sabida, confianza: 1, motor: 'frase', parecidas: [sabida] };
  const respaldo = clasificarRespaldo(texto);
  if (!nlp) return respaldo;
  let r;
  try { r = await nlp.process('es', conSinonimos(texto)); } catch (e) {
    console.warn(`[ASISTENTE] NLP.js no pudo leer el mensaje: ${e.message}`);
    return respaldo;
  }
  // El puntaje de cada tema junta los dos motores; lo que no conocen resta, y
  // más si es la mitad o más de la pregunta ("¿quién ganó el partido?")
  const puntos = new Map(), sumar = (i, x) => INTENCIONES[i] && puntos.set(i, (puntos.get(i) || 0) + x);
  for (const c of r.classifications || []) sumar(c.intent, PESO_NLP * c.score);
  for (const [i, c] of respaldo.orden || []) sumar(i, (1 - PESO_NLP) * Math.min(1, c));
  const orden = [...puntos].sort((a, b) => b[1] - a[1]), [mejor, segundo] = orden, parecidas = respaldo.confianza ? orden.slice(0, 3).map(([i]) => i) : [];
  if (process.env.VER_MOTORES) console.log(`[MOTOR] ${JSON.stringify([texto, (r.classifications || []).slice(0, 4).map(c => [c.intent, +c.score.toFixed(3)]), respaldo.confianza.toFixed(3), respaldo.comunes, respaldo.ajenas, respaldo.conocidas, respaldo.orden])}`);
  const resta = RESTA_AJENA * Math.min(3, respaldo.ajenas || 0) * (respaldo.ajenas >= respaldo.conocidas ? 1.5 : 1);
  const seguro = mejor && respaldo.confianza && mejor[1] - resta >= CONFIANZA && mejor[1] - (segundo?.[1] || 0) >= VENTAJA;
  return { intencion: seguro ? mejor[0] : null, confianza: seguro ? mejor[1] : 0, motor: 'nlp.js', parecidas };
}

module.exports = { preparar, clasificar, clasificarRespaldo };
