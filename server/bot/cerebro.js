// Motor que entiende la pregunta. Usa NLP.js (AXA, licencia MIT): corre dentro
// de este mismo servidor, sin claves, sin costo por mensaje y sin enviar datos
// de clientes a nadie. Si no está instalado, falla o duda, responde el motor de
// respaldo de este archivo; el CRM nunca depende del asistente para arrancar.
const { INTENCIONES } = require('./intenciones');
const { MESES, palabras, raiz } = require('./texto');

const CONFIANZA_NLP = 0.75;
const CONFIANZA_RESPALDO = 0.5;

// ── Respaldo: parecido de cada frase con la pregunta (coseno con pesos: una
// palabra que está en todas las intenciones pesa poco) ──────────────────────
// "que", "hay" o "este" están en cualquier pregunta: solo cuentan si no hay más
const VACIAS = new Set('que quien quienes cual cuales como cuanto cuanta cuantos cuantas hay tengo tiene tienen a al el la los las un una de del en este esta se me mi lo le les es son por para con dame dime muestra muestrame y o si'.split(' '));
const vector = (frase) => {
  // "marzo" vale como "mes": cuál es lo lee entidades.js
  const ws = palabras(frase).map(w => (MESES.includes(w) ? 'mes' : w)), utiles = ws.filter(w => !VACIAS.has(w));
  return [...new Set((utiles.length ? utiles : ws).map(raiz))];
};
const FRASES = Object.entries(INTENCIONES).flatMap(([intencion, frases]) => frases.map(f => ({ intencion, raices: vector(f) })));
const enCuantas = new Map();
for (const frases of Object.values(INTENCIONES)) {
  for (const r of new Set(frases.flatMap(vector))) enCuantas.set(r, (enCuantas.get(r) || 0) + 1);
}
const TOTAL = Object.keys(INTENCIONES).length;
const peso = (r) => Math.log(1 + TOTAL / enCuantas.get(r)) ** 2;
const norma = (rs) => Math.sqrt(rs.reduce((s, r) => s + peso(r) ** 2, 0));

function clasificarRespaldo(texto) {
  // Lo que no conoce (nombres propios, códigos) no cuenta ni a favor ni en contra
  const suyas = vector(texto).filter(r => enCuantas.has(r));
  if (!suyas.length) return { intencion: null, confianza: 0, motor: 'respaldo' };
  const n = norma(suyas);
  let mejor = { intencion: null, confianza: 0 };
  for (const f of FRASES) {
    const comunes = f.raices.filter(r => suyas.includes(r));
    const confianza = comunes.reduce((s, r) => s + peso(r) ** 2, 0) / (n * norma(f.raices));
    if (confianza > mejor.confianza) mejor = { intencion: f.intencion, confianza };
  }
  return { ...mejor, intencion: mejor.confianza >= CONFIANZA_RESPALDO ? mejor.intencion : null, motor: 'respaldo' };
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
      for (const [intencion, frases] of Object.entries(INTENCIONES)) frases.forEach(f => motor.addDocument('es', f, intencion));
      await motor.train();
      nlp = motor;
    } catch (e) {
      console.warn(`[ASISTENTE] NLP.js no disponible, se usa el motor de respaldo: ${e.message}`);
    }
    return !!nlp;
  })();
  return preparando;
}

async function clasificar(texto) {
  if (nlp) {
    try {
      const r = await nlp.process('es', texto);
      if (INTENCIONES[r.intent] && r.score >= CONFIANZA_NLP) return { intencion: r.intent, confianza: r.score, motor: 'nlp.js' };
    } catch (e) {
      console.warn(`[ASISTENTE] NLP.js no pudo leer el mensaje: ${e.message}`);
    }
  }
  return clasificarRespaldo(texto);
}

module.exports = { preparar, clasificar, clasificarRespaldo };
