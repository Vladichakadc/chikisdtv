// "Recuérdame llamar a Abel el viernes a las 3": saca qué y para cuándo, y lo
// propone para confirmar. "¿Qué recordatorios tengo?" los lista. Va antes que las
// demás reglas porque lo que se quiere recordar puede hablar de cualquier tema.
const { proponer } = require('./acciones');
const { buscarClientes } = require('./clientes');
const { nombreDe } = require('./entidades');
const { permiteAcciones } = require('./limites');
const { MAX_TEXTO, pendientes } = require('../services/recordatoriosPersonales');
const { MESES, plano, ruta } = require('./texto');

const DIAS = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];
const DIAS_TILDE = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const NUM = { un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, quince: 15, veinte: 20, treinta: 30, media: 30, cuarto: 15 };
// Las largas primero: "una" no es "un"
const N = `\\d{1,3}|${Object.keys(NUM).filter(k => !['media', 'cuarto'].includes(k)).sort((a, b) => b.length - a.length).join('|')}`;
const num = (v) => NUM[v] ?? Number(v);
const dos = (n) => String(n).padStart(2, '0');

// Sin tildes ni mayúsculas, pero con las mismas posiciones: así se quita del
// texto original lo que ya se entendió ("el viernes") y queda lo que hay que hacer
const igualar = (s) => [...s].map(c => { const p = c.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); return p.length === c.length ? p : ' '.repeat(c.length); }).join('');

const PIDE = new RegExp('^(?:(?:oye|hola|chiki|por favor|porfa)[, ]+)*(?:(?:(?:me )?(?:puedes|podrias)|quiero que|necesito que) )?(?:'
  + '(?:recuerdame|recuerdeme|recordame|recordarme|me recuerd[ae]s|acuerdame|acordame|(?:hazme|haceme|hacerme|me haces) acordar)'
  + '|(?:ponme|poneme|ponerme|pon|crea|creame|crear|agenda|agendame|haz|hazme|programa|programame|anota|anotame|agrega|agregame|guarda|guardame|nuevo)( un| el)? recordatorio)\\b[ ,:]*');
// "recuérdame cuánto debe Ana" es una pregunta, no algo para después
const PREGUNTA = /^(que (plan|cuenta|pantalla|dia|fecha|hora|cliente|medio|clave|usuario|fallas?|tengo que hacer)|cuant[oa]s?|cuando|cual(es)?|quien(es)?|a quien(es)?|como|donde|por que|(el|los|la|las) (telefono|celular|numero|datos|clave|contrasena|usuario|accesos|claves|deudas?|saldo|precio))\b/;
const REPITE = new RegExp(`\\b(cada (dia|semana|quincena|mes|ano|hora|\\d+|${DIAS.join('|')})|todos los (dias|meses|${DIAS.join('|')})|todas las (semanas|mananas|tardes|noches)|diariamente|semanalmente|mensualmente)\\b`);
// Un recordatorio se guarda sin cifrar: ahí no va una clave
const LLEVA_CLAVE = /\b(clave|contrasena|password|pin)\b(?: (?:de|del) (?:la )?[\w-]+(?: [\w-]+)?)?(?: (?:es|son)\b| ?[:=])/;
const LISTA = /\b(mis|mi|los|que|cuales|cuantos|ver|muestra\w*|lista|hay|tengo|tienes)\b.*\brecordatorios?\b|^recordatorios?( pendientes| de hoy)?$|\b(borr\w*|elimin\w*|quit\w*|cancel\w*|cambi\w*|edit\w*|mueve|aplaz\w*|pospon\w*|marca\w*|ya hice|ya cumpli)\b.*\brecordatorios?\b/;
const DE_CLIENTES = /\b(mand\w*|envi\w*|hicimos|hice \w+ a|quien(es)?|cobros?|pagos?|renovaci\w*|client\w*|whatsapp|como)\b/;

// La hora de quien pregunta, como si fuera UTC para poder sumar sin sorpresas
function ahoraEn(zona, ahora = new Date()) {
  const f = (timeZone) => new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  let formato;
  try { formato = f(zona || 'America/Bogota'); } catch { formato = f('America/Bogota'); }
  const p = Object.fromEntries(formato.formatToParts(ahora).map(x => [x.type, x.value]));
  return new Date(Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute));
}
const iso = (d) => d.toISOString().slice(0, 10);

// Qué, qué día y a qué hora. `falta`: 'cuando' | 'que'. `error`: por qué no se puede.
function entender(pedido, ahora) {
  let queda = pedido, base = igualar(pedido);
  const sacar = (re) => {
    const m = re.exec(base);
    if (!m) return null;
    const vacio = ' '.repeat(m[0].length), quitar = (s) => s.slice(0, m.index) + vacio + s.slice(m.index + m[0].length);
    queda = quitar(queda); base = quitar(base);
    return m;
  };
  const hoy = new Date(Date.UTC(ahora.getUTCFullYear(), ahora.getUTCMonth(), ahora.getUTCDate())), mas = (n) => new Date(hoy.getTime() + n * 86400000);
  let dia = null, h = null, min = 0, parte = null;

  // En 2 horas, en 3 días
  const en = sacar(new RegExp(`\\b(?:para )?(?:en|dentro de) (?:(media) hora|(${N}) (minutos?|horas?|dias?|semanas?|mes|meses)( y media)?)\\b`));
  if (en) {
    const n = en[1] ? 30 : num(en[2]), u = en[1] ? 'minuto' : en[3];
    if (/^(minuto|hora)/.test(u)) {
      const d = new Date(ahora.getTime() + (/^hora/.test(u) ? n * 60 + (en[4] ? 30 : 0) : n) * 60000);
      dia = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())); h = d.getUTCHours(); min = d.getUTCMinutes();
    } else if (/^mes/.test(u)) {
      const fin = new Date(Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth() + n + 1, 0)).getUTCDate();
      dia = new Date(Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth() + n, Math.min(hoy.getUTCDate(), fin)));
    } else dia = mas(/^semana/.test(u) ? n * 7 : n);
  }

  // La hora va antes que el día: "a las 8 de la mañana" no es "mañana"
  const exacta = h !== null;
  if (!exacta) {
    const MER = '(am|pm|a\\. ?m\\.?|p\\. ?m\\.?)(?![a-z])';
    const a = sacar(new RegExp(`\\b(?:para )?a (?:eso de )?las? (${N})(?:(?::| y |\\.)(\\d{2}|media|cuarto|${N}))?(?: en punto)?(?: ?${MER}| (?:de|por|en) la (manana|tarde|noche|madrugada))?(?![\\d:])`));
    const b = a ? null : sacar(new RegExp(`\\b(\\d{1,2})(?::(\\d{2}))? ?${MER}`)) || sacar(/\b(\d{1,2}):(\d{2})\b/);
    const x = a || b;
    if (x) {
      h = num(x[1]); min = x[2] ? num(x[2]) : 0;
      parte = x[3] ? (/^p/.test(x[3]) ? 'tarde' : 'manana') : x[4] || null;
    } else if (sacar(/\b(?:para )?(?:al?|el) medio ?dia\b/)) { h = 12; parte = 'manana'; }
    if (h !== null && (h > 23 || min > 59)) return { error: 'Esa hora no existe. Dímela así: "a las 3 de la tarde".' };
    const suelta = sacar(/\b(?:por|en|a|para) la (manana|tarde|noche)\b/) || sacar(/\b(?:para )?est[ae] (tarde|noche)\b/);
    if (suelta) {
      if (/est[ae]/.test(suelta[0])) dia = hoy;
      if (h === null) { h = { manana: 9, tarde: 15, noche: 19 }[suelta[1]]; parte = 'fija'; } else parte ??= suelta[1];
    }
  }

  if (!dia) {
    const P = '\\b(?:para )?', mes = MESES.join('|');
    let m;
    if (sacar(new RegExp(`${P}pasado manana\\b`))) dia = mas(2);
    else if (sacar(new RegExp(`${P}manana(?: mismo)?\\b`))) dia = mas(1);
    else if (sacar(new RegExp(`${P}hoy(?: mismo)?\\b`))) dia = hoy;
    else if ((m = sacar(new RegExp(`${P}(?:el )?(?:(?:${DIAS.join('|')}),? )?(?:dia )?(\\d{1,2}|primero) de (${mes})(?: (?:de |del )?(20\\d\\d))?\\b`)))) {
      const n = m[1] === 'primero' ? 1 : Number(m[1]), i = MESES.indexOf(m[2]);
      dia = new Date(Date.UTC(Number(m[3]) || hoy.getUTCFullYear(), i, n));
      if (!m[3] && dia < hoy) dia = new Date(Date.UTC(hoy.getUTCFullYear() + 1, i, n));
      if (dia.getUTCMonth() !== i) return { error: 'Esa fecha no existe. ¿Para qué día es?' };
    } else if ((m = sacar(new RegExp(`${P}(?:el )?(\\d{1,2})/(\\d{1,2})(?:/(20\\d\\d))?\\b`)))) {
      dia = new Date(Date.UTC(Number(m[3]) || hoy.getUTCFullYear(), m[2] - 1, m[1]));
      if (!m[3] && dia < hoy) dia = new Date(Date.UTC(hoy.getUTCFullYear() + 1, m[2] - 1, m[1]));
      if (dia.getUTCMonth() !== m[2] - 1) return { error: 'Esa fecha no existe. ¿Para qué día es?' };
    // "llamar a Domingo" es un cliente
    } else if ((m = sacar(new RegExp(`(?<!\\ba )${P}(?:(?:el|este) )?(?:proximo )?(${DIAS.join('|')})(?: (?:que viene|proximo|siguiente))?(?: (\\d{1,2})(?! ?(?:mil|pantallas?|creditos?)))?\\b`)))) {
      dia = mas(((DIAS.indexOf(m[1]) - hoy.getUTCDay() + 7) % 7) || 7);
      // "el viernes 9": manda el número
      if (m[2]) for (let i = 0; i < 366; i++) if (mas(i).getUTCDate() === Number(m[2]) && mas(i).getUTCDay() === DIAS.indexOf(m[1])) { dia = mas(i); break; }
    } else if ((m = sacar(new RegExp(`${P}el (?:dia )?(\\d{1,2})\\b(?! ?(?:de|mil|%))`)))) {
      const n = Number(m[1]);
      if (n < 1 || n > 31) return { error: 'Esa fecha no existe. ¿Para qué día es?' };
      for (let i = 0; i < 62; i++) if (mas(i).getUTCDate() === n) { dia = mas(i); break; }
    } else if (sacar(new RegExp(`${P}(?:la )?(?:(?:proxima|otra|siguiente) semana|semana que viene)\\b`))) dia = mas(((1 - hoy.getUTCDay() + 7) % 7) || 7);
    else if (sacar(new RegExp(`${P}(?:a |el )?fin(?:es)? de mes\\b`))) dia = new Date(Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth() + 1, 0));
  }

  if (h !== null && !exacta && parte !== 'fija') {
    if (['tarde', 'noche'].includes(parte)) { if (h < 12) h += 12; } else if (['manana', 'madrugada'].includes(parte)) { if (h === 12 && parte === 'madrugada') h = 0; }
    // Sin decir de qué parte del día: de 1 a 6 es la tarde, y hoy vale la que falta
    else if (h >= 1 && h <= 6) h += 12;
    else if (h < 12 && (!dia || +dia === +hoy) && hoy.getTime() + (h * 60 + min) * 60000 <= ahora.getTime() && hoy.getTime() + ((h + 12) * 60 + min) * 60000 > ahora.getTime()) h += 12;
  }
  const cuando = (d) => d.getTime() + (h * 60 + min) * 60000;
  if (h !== null && !dia) dia = cuando(hoy) > ahora.getTime() ? hoy : mas(1);

  const texto = queda.replace(/\s+/g, ' ').trim().replace(/^[\s,:;.-]+|[\s,:;.-]+$/g, '')
    .replace(/^(?:(?:de|para|que) )?(?:(?:tengo|debo|hay) (?:que )?)(?=\S)/i, '').replace(/^(?:que|de|para) (?=\S)/i, '').replace(/\s+([,.;])/g, '$1').trim();
  if (!texto || /^(que|de|para|el|la|un)$/i.test(texto)) return { falta: 'que' };
  const limpio = texto[0].toUpperCase() + texto.slice(1);
  if (!dia) return { falta: 'cuando', texto: limpio };
  if (dia < hoy || (h !== null && cuando(dia) <= ahora.getTime())) return { error: 'Esa hora ya pasó. ¿Para cuándo te lo pongo?', texto: limpio };
  return { texto: limpio, fecha: iso(dia), hora: h === null ? null : `${dos(h)}:${dos(min)}` };
}

const horaDice = (hora) => { const [h, m] = hora.split(':').map(Number); return `${h % 12 || 12}:${dos(m)} ${h < 12 ? 'am' : 'pm'}`; };
// "mañana a las 3:00 pm", "el viernes 2 de enero de 2027"
function cuandoDice({ fecha, hora }, ahora) {
  const d = new Date(fecha), n = Math.round((d - Date.parse(iso(ahora))) / 86400000);
  const dia = n === 0 ? 'hoy' : n === 1 ? 'mañana' : n === -1 ? 'ayer' : `el ${DIAS_TILDE[d.getUTCDay()]} ${d.getUTCDate()} de ${MESES[d.getUTCMonth()]}${d.getUTCFullYear() !== ahora.getUTCFullYear() ? ` de ${d.getUTCFullYear()}` : ''}`;
  return hora ? `${dia} a la${/^(01|13)/.test(hora) ? '' : 's'} ${horaDice(hora)}` : dia;
}

const presentar = (l) => l.map(({ customerId, ...r }) => ({ ...r, a: ruta(customerId) || undefined }));

async function listar(usuario, ahora) {
  const l = await pendientes(usuario.id);
  if (!l.length) return { texto: 'No tienes recordatorios pendientes. Dime, por ejemplo, "recuérdame llamar a Ana mañana a las 3".', intencion: 'recordatorios' };
  return { texto: `Tienes ${l.length} ${l.length === 1 ? 'recordatorio pendiente' : 'recordatorios pendientes'}. ${l.length === 1 ? 'Es' : 'El primero es'} ${l[0].texto[0].toLowerCase()}${l[0].texto.slice(1)}, ${cuandoDice(l[0], ahora)}.`, recordatorios: presentar(l), intencion: 'recordatorios' };
}

// null: no habla de recordatorios propios
async function recordar(original, usuario, { zona, reloj } = {}) {
  const pedido = String(original).normalize('NFC').replace(/[¿¡?!]/g, '').replace(/\s+/g, ' ').trim(), base = igualar(pedido), ahora = ahoraEn(zona, reloj);
  const pide = base.match(PIDE);
  if (!pide) return LISTA.test(plano(pedido)) && !DE_CLIENTES.test(plano(pedido)) ? listar(usuario, ahora) : null;
  const resto = pedido.slice(pide[0].length), t = base.slice(pide[0].length);
  if (!/recordatorio/.test(pide[0]) && (PREGUNTA.test(t) || /^qué\b/i.test(resto) || /^qué /i.test(resto))) return null;
  const r = { intencion: 'recordar' };
  if (!permiteAcciones()) return { ...r, texto: 'El asistente está en modo de solo consulta.' };
  if (LLEVA_CLAVE.test(t)) return { ...r, texto: 'No guardo claves en un recordatorio, porque ahí quedarían a la vista. Pídemelo sin la clave; la puedes consultar en Cuentas Padre.' };
  if (REPITE.test(t)) return { ...r, texto: 'Todavía no hago recordatorios que se repiten. Dime la próxima fecha y te lo pongo una vez.' };
  const x = entender(resto, ahora);
  if (x.falta === 'que') return { ...r, texto: '¿Qué te recuerdo y para cuándo? Por ejemplo: "recuérdame llamar a Ana mañana a las 3".' };
  if (x.texto?.length > MAX_TEXTO) return { ...r, texto: `Dímelo más corto, en máximo ${MAX_TEXTO} letras.` };
  if (x.falta || x.error) return { ...r, texto: x.error || '¿Para cuándo te lo recuerdo?', sugerencias: x.texto ? ['hoy', 'mañana', 'el lunes'].map(c => `Recuérdame ${x.texto[0].toLowerCase()}${x.texto.slice(1)} ${c}`.slice(0, 300)).slice(x.error ? 1 : 0) : undefined };
  // Si nombra a un solo cliente, el recordatorio lleva a su ficha
  const tokens = nombreDe(x.texto).filter(w => /[a-z]/.test(w)), l = tokens.length ? await buscarClientes(tokens, { completas: true }) : [];
  const cuando = cuandoDice(x, ahora);
  return { ...r, ...proponer(usuario.id, 'recordar', { ...x, customerId: l.length === 1 ? l[0].customerId : null }, {
    titulo: 'Poner recordatorio', detalle: `${x.texto} · ${cuando}`,
    hecho: `Listo, te lo recuerdo ${cuando}. El aviso sale aquí, en la aplicación: si está cerrada, lo verás al abrirla.`,
  }) };
}

module.exports = { ahoraEn, cuandoDice, entender, presentar, recordar };
