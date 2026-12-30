// Lo que Chiki comenta solo mientras anda por la página: cómo va el negocio, el
// clima y consejos. Las cifras salen de las mismas consultas del chat y nunca
// nombra a un cliente, porque puede decirlo en voz alta.
const { FUENTE, clima, fraseClima, lugarDeZona } = require('../services/clima');
const { enCache } = require('../utils/cacheDashboard');
const { buscarClientes } = require('./clientes');
const { POR_PAGINA, preguntasDe } = require('./porPagina');
const { puntosDeHoy } = require('./resumenDia');
const { festejoDelAnio } = require('./superados');
const { plano } = require('./texto');

const TIPS = [
  ['tip_antes', 'Escríbele al cliente dos o tres días antes de que venza. Es más fácil renovar que recuperarlo.', '¿Quién vence en los próximos 3 días?'],
  ['tip_anual', 'A quien paga cada mes a tiempo, ofrécele un plan más largo. Tú cobras una vez y el cliente se despreocupa.', '¿Quiénes son mis mejores clientes?'],
  ['tip_solucion', 'Al cerrar una falla, anota qué la arregló. Así la próxima vez te digo qué funciona.', '¿Qué fallas hay abiertas?'],
  ['tip_baja', 'Cuando alguien se vaya, registra el motivo. Con eso sabemos qué mejorar.', '¿Por qué se van los clientes?'],
  ['tip_padre', 'Revisa las cuentas padre antes del fin de semana. Si una vence, se quedan sin servicio varios clientes a la vez.', '¿Qué cuentas padre vencen?'],
  ['tip_referidos', 'Pregúntale a un cliente contento si conoce a alguien más. Los referidos llegan con confianza.', '¿Quién ha referido clientes?'],
  ['tip_telefono', 'Con el teléfono guardado, WhatsApp abre directo en el chat del cliente.', '¿Qué clientes no tienen teléfono?'],
  ['tip_voz', 'También puedes hablarme. Tócame y usa el micrófono.', null],
  ['tip_falla', 'Pega aquí el mensaje de un cliente con una falla y te doy los pasos para enviarle.', null],
  ['tip_deuda', 'Mientras más vieja es una deuda, más cuesta cobrarla. Empieza por la más reciente.', '¿Quién me debe?'],
].map(([clave, texto, pregunta]) => ({ clave, tipo: 'tip', texto, pregunta }));

const CIFRAS = [
  ['libres', '¿Hay pantallas libres?'], ['planes_vendidos', '¿Qué plan se vende más?'], ['mejor_mes', '¿Cuál fue el mejor mes?'],
  ['medios_pago', '¿Por qué medio me pagan más?'], ['nuevos', '¿Cuántos clientes nuevos llegaron este mes?'],
];
const MAX_LETRAS = 170;
// La primera frase basta para comentarla de pasada; el resto está al preguntarle
const primera = (t) => String(t || '').split(/(?<=[.?!])\s+(?=[A-ZÁÉÍÓÚ¿])/)[0].trim();

async function cifras() {
  const { consultas } = require('./consultas'); // se carga aquí: consultas usa medio asistente
  const l = await Promise.all(CIFRAS.map(async ([clave, pregunta]) => {
    try {
      const texto = primera((await consultas[clave]?.(pregunta, {}))?.texto);
      return texto && texto.length <= MAX_LETRAS && !/^(No |Ning|Aún|Estos|Eso)/.test(texto) ? { clave: `dato_${clave}`, tipo: 'dato', texto, pregunta } : null;
    } catch { return null; }
  }));
  return l.filter(Boolean);
}

// ¿La frase nombra a un cliente? Una mayúscula después del comienzo que coincide
// con un nombre, un apellido o un nickname. Ante la duda se toma por nombre.
function nombra(texto, nombres) {
  const l = String(texto).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  return l.some((w, i) => nombres.has(plano(w)) && (i > 0 ? /^\p{Lu}/u.test(w) || w.length > 5 : false));
}
const nombresDe = async () => new Set((await buscarClientes(null)).flatMap(c => [c.nombre, ...(c.nicknames || [])].flatMap(x => plano(x).split(/[^a-z0-9]+/))).filter(w => w.length > 2));

const TITULO = { '/admin': 'el Dashboard' };
// Lo de la página abierta: la respuesta corta a su primera pregunta que diga algo.
// Si ninguna sirve para decirla en voz alta, solo ofrece contestarla.
async function dePagina(ruta) {
  const preguntas = preguntasDe(ruta), base = { clave: `pagina_${ruta}`, tipo: 'pagina' };
  const { responder } = require('./index'); // se carga aquí: index usa medio asistente
  const nombres = await nombresDe();
  for (const pregunta of preguntas) {
    const r = await responder(pregunta, { id: 0 }).catch(() => null), texto = primera(r?.texto);
    if (r?.intencion && texto && texto.length <= MAX_LETRAS && !/^(No |Ning|Aún|Estos|Eso)/.test(texto) && !nombra(texto, nombres)) return { ...base, texto, pregunta };
  }
  return { ...base, texto: `¿Te ayudo con ${TITULO[ruta] || 'esta página'}? ${preguntas[0]}`, pregunta: preguntas[0] };
}

// `zona`: la del equipo, para saber de qué ciudad es el clima. `ruta`: la página abierta
async function comentarios({ zona, ruta } = {}) {
  const propia = Object.hasOwn(POR_PAGINA, String(ruta)) ? enCache(`asistente-pagina-${ruta}`, () => dePagina(ruta)).catch(() => null) : null;
  const [f, puntos, datos, c, pagina] = await Promise.all([festejoDelAnio().catch(() => null), puntosDeHoy().catch(() => []), enCache('asistente-cifras', cifras), clima(lugarDeZona(zona)), propia]);
  return [
    // `claves`: el equipo celebra si alguna no la ha celebrado hoy
    ...(f ? [{ clave: `festejo_${f.claves.join('_')}`, tipo: 'dato', buena: true, claves: f.claves, texto: f.texto, pregunta: '¿En qué superamos el año pasado?' }] : []),
    ...(pagina ? [pagina] : []),
    ...(c ? [{ clave: 'clima', tipo: 'clima', cielo: c.tipo, texto: fraseClima(c), fuente: FUENTE, pregunta: null }] : []),
    ...puntos.map(p => ({ clave: `hoy_${p.clave}`, tipo: 'dato', texto: `${p.titulo}: ${p.detalle}.`, pregunta: p.pregunta, buena: p.buena || undefined })),
    ...datos.filter(d => d.texto !== pagina?.texto), ...TIPS,
  ];
}

module.exports = { TIPS, comentarios, nombra, primera };
