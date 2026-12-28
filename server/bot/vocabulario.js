// Frases que el micrófono local (client: asistente/microfonoLocal.js) usa para
// oír mejor: las preguntas que entiende el asistente, los códigos de cuentas y
// los nombres de clientes, escritos como se dicen. Sin usuarios, contraseñas,
// teléfonos ni montos.
const { CuentaPadre } = require('../models');
const { INTENCIONES } = require('./intenciones');
const { TIPOS_FALLA } = require('../utils/catalogoFallas');
const { buscarClientes } = require('./clientes');
const { MESES, plano } = require('./texto');

const MAX_CLIENTES = 1500;

// El reconocedor solo conoce las palabras con su tilde; las frases de
// entrenamiento van sin ella.
const CON_TILDE = Object.fromEntries(('vendí perdí recibí pagué ayúdame caído caídos gané facturé recuperé renové llamé escribí contacté cobré hablé pagó venció renovó canceló volvió dejó bajó subió entró compró cumplió pidió quedó '
  + 'próximo próximos próxima próximas último últimos última últimas muéstrame búscame teléfono número código crédito créditos dólar dólares inglés fútbol electrónico '
  + 'señal imagen película películas aplicación garantía garantías todavía energía días día así está están estás estará qué quién quiénes cuál cuáles cómo cuándo cuánto cuántos cuánta cuántas dónde por qué '
  + 'pérdida pérdidas análisis explícame según más mío ahí aquí después también debería podría entraría faltaría vendería alcanzará año años mañana pequeño dueño contraseña').split(' ').map(w => [plano(w), w]));
const comoSeDice = (frase) => frase.toLowerCase().replace(/[^a-záéíóúüñ ]/g, ' ').split(' ').filter(Boolean)
  .map(w => CON_TILDE[plano(w)] || w.replace(/cion$/, 'ción').replace(/sion$/, 'sión')).join(' ');

const HASTA_29 = 'cero uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciséis diecisiete dieciocho diecinueve veinte veintiuno veintidós veintitrés veinticuatro veinticinco veintiséis veintisiete veintiocho veintinueve'.split(' ');
const DECENAS = { 3: 'treinta', 4: 'cuarenta', 5: 'cincuenta', 6: 'sesenta', 7: 'setenta', 8: 'ochenta', 9: 'noventa' };
const CENTENAS = ['', 'ciento', 'doscientos', 'trescientos', 'cuatrocientos', 'quinientos', 'seiscientos', 'setecientos', 'ochocientos', 'novecientos'];
function enPalabras(n) {
  if (n < 30) return HASTA_29[n];
  if (n < 100) return DECENAS[Math.floor(n / 10)] + (n % 10 ? ` y ${HASTA_29[n % 10]}` : '');
  if (n === 100) return 'cien';
  return CENTENAS[Math.floor(n / 100)] + (n % 100 ? ` ${enPalabras(n % 100)}` : '');
}

const LETRAS = { a: 'a', b: 'be', c: 'ce', d: 'de', e: 'e', f: 'efe', g: 'ge', h: 'hache', i: 'i', j: 'jota', k: 'ka', l: 'ele', m: 'eme', n: 'ene', o: 'o', p: 'pe', q: 'cu', r: 'erre', s: 'ese', t: 'te', u: 'u', v: 've', x: 'equis', y: 'ye', z: 'zeta' };
// "M001" → "eme uno"
function cuentaHablada(id) {
  const m = plano(id).match(/^([a-z])0*(\d{1,3})$/);
  return m && LETRAS[m[1]] ? `${LETRAS[m[1]]} ${enPalabras(Number(m[2]))}` : null;
}

const DE_CLIENTE = ['cuándo vence', 'cuánto debe', 'ficha de', 'ya llamé a', 'busca a', 'teléfono de', 'cuándo pagó', 'qué plan tiene'];

function armarFrases({ clientes = [], cuentas = [] }) {
  const f = Object.values(INTENCIONES).flat().map(comoSeDice);
  for (const m of MESES) f.push(`ventas de ${m}`, `compara ${m} con`, `cuánto vendí en ${m}`, `con ${m}`);
  for (let n = 1; n <= 31; n++) f.push(`quién vence en ${enPalabras(n)} días`);
  for (const c of [500, 506, 508, 509, 513]) f.push(`qué hago con el error ${enPalabras(c)}`, `me sale error ${enPalabras(c)}`);
  f.push('quién me debe', 'cuánto me deben', 'ya llamé a', 'ya le escribí a', 'ya contacté a', 'y mañana', 'y el mes pasado', 'cuánto debe', 'cuándo vence', 'ver más');

  const habladas = [...new Set(cuentas.map(cuentaHablada).filter(Boolean))];
  const tipos = TIPOS_FALLA.filter(t => t !== 'Otra').map(t => comoSeDice(t.replace(/FlujoTV:.*/, 'error de la aplicación')));
  tipos.forEach((t, i) => f.push(`registra falla ${t} en la cuenta ${habladas[i % habladas.length] || 'eme uno'}`, `registra falla ${t} en ${habladas[i % habladas.length] || 'eme uno'} pantalla ${enPalabras(1 + (i % 9))}`, `registra falla ${t} de`));
  habladas.forEach((c, i) => f.push(`en ${c} pantalla ${enPalabras(1 + (i % 9))}`, `cuenta ${c}`));

  clientes.slice(0, MAX_CLIENTES).forEach((c, i) => {
    const n = c.nombre && comoSeDice(c.nombre);
    if (n) f.push(n, `${DE_CLIENTE[i % DE_CLIENTE.length]} ${n}`);
  });
  return [...new Set(f)];
}

async function vocabulario() {
  const [clientes, cuentas] = await Promise.all([buscarClientes(null), CuentaPadre.findAll({ attributes: ['cuentaId'], raw: true })]);
  return armarFrases({ clientes, cuentas: cuentas.map(c => c.cuentaId) });
}

module.exports = { vocabulario, armarFrases, enPalabras };
