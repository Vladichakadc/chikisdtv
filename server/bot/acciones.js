// Lo único que el asistente puede ESCRIBIR: registrar una falla, marcar un
// cliente como contactado y poner un recordatorio propio (recordar.js). Primero propone y muestra qué va a guardar; solo se
// guarda si la misma persona lo confirma, una vez y antes de 2 minutos.
const { randomUUID } = require('crypto');
const { CuentaPadre, BotAccion } = require('../models');
const { pantallasEnUso, registrarFalla } = require('../services/fallasCuenta');
const { registrarRecordatorio } = require('../services/recordatorios');
const { crearRecordatorio } = require('../services/recordatoriosPersonales');
const { todayStr } = require('../utils/dateUtils');
const { GRUPOS_SOLUCION } = require('../utils/catalogoFallas');
const { invalidarCache } = require('../utils/cacheDashboard');
const { buscarClientes } = require('./clientes');
const { tareas } = require('./consultas');
const { tipoFallaDe, nombreDe, porCodigo } = require('./entidades');
const { reconocer } = require('./sintomas');
const { plano, palabras } = require('./texto');

const SOLUCIONES = GRUPOS_SOLUCION.flatMap(g => g.soluciones);
const VIGENCIA_MS = 2 * 60 * 1000;
const MAX_PENDIENTES = 200;
const propuestas = new Map(); // en memoria: si el servidor se reinicia, se vuelve a pedir

const HERRAMIENTAS = {
  registrar_falla: (d, email) => registrarFalla(d, email),
  marcar_contacto: async ({ contactos }, email) => {
    for (const c of contactos) {
      const r = await registrarRecordatorio(c, email);
      if (r.error) return r;
    }
    return { ok: true };
  },
  recordar: (d, _email, usuarioId) => crearRecordatorio(d, usuarioId),
};

function cual(texto) {
  const t = plano(texto);
  // "¿a quién llamé?" es una pregunta, no una orden
  if (/\b(quien|quienes|cuantos|cuantas|cuando)\b|^\W*(y |oye |chiki )*como\b/.test(t)) return null;
  if (/\b(registra|registrar|registrale|reporta|reportar|anota|anotar)\b/.test(t)) return 'registrar_falla';
  if (/\b(ya (lo |la |le )?(llame|escribi|contacte|cobre|hable)|marca\w* .*(contactad[oa]|hech[oa]|list[oa]))\b/.test(t)) return 'marcar_contacto';
  return null;
}

function proponer(usuarioId, herramienta, datos, { titulo, detalle, hecho }) {
  const ahora = Date.now();
  // Una propuesta por persona: la nueva reemplaza a la anterior
  for (const [id, p] of propuestas) if (p.vence < ahora || p.usuarioId === usuarioId) propuestas.delete(id);
  if (propuestas.size >= MAX_PENDIENTES) propuestas.delete(propuestas.keys().next().value);
  const id = randomUUID();
  propuestas.set(id, { usuarioId, herramienta, datos, detalle, hecho, vence: ahora + VIGENCIA_MS });
  return { texto: 'Revisa y confirma:', accion: { id, titulo, detalle, segundos: VIGENCIA_MS / 1000 } };
}

const tipoDicho = (t) => reconocer(t).tipo || tipoFallaDe(t);
const elegir = (l, frase) => ({ texto: `Hay ${l.length} clientes que coinciden. ¿Cuál es?`, sugerencias: l.slice(0, 5).map(c => frase(c)) });

async function prepararFalla(completo, usuarioId) {
  // "..., solucionada: Se liberó memoria" la deja cerrada con lo que funcionó
  const [, antes, resto] = completo.match(/^(.*?),? *\bsolucionada\b *:? *(.*)$/i) || [], cerrada = antes !== undefined, texto = cerrada ? antes : completo;
  const dicha = plano(resto), solucion = cerrada && dicha ? SOLUCIONES.find(s => plano(s) === dicha) || resto.trim().slice(0, 200) : null;
  const cola = cerrada ? `, solucionada${solucion ? `: ${solucion}` : ''}` : '';
  const ws = palabras(texto);
  const cuentas = porCodigo(ws, (await CuentaPadre.findAll({ attributes: ['cuentaId'], raw: true })).map(c => c.cuentaId), id => id);
  const enUso = await pantallasEnUso();
  let [pantalla] = porCodigo(ws, enUso, p => p.idPantalla);
  if (!cuentas.length && !pantalla) {
    const tokens = nombreDe(texto);
    const l = tokens.length ? await buscarClientes(tokens) : [];
    if (!l.length) return { texto: tokens.length ? `No encontré una cuenta ni un cliente con "${tokens.join(' ')}".` : 'Dime qué pasó y a quién: el cliente, la pantalla o la cuenta padre. Por ejemplo: "Registra falla sin señal en la cuenta M1".' };
    const tipo = tipoDicho(texto) || '';
    if (l.length > 1) return elegir(l, c => `Registra falla ${tipo} de ${c.customerId}${cola}`.replace('  ', ' '));
    const suyas = enUso.filter(p => String(p.customerId || '').trim() === l[0].customerId);
    if (!suyas.length) return { texto: `${l[0].nombre} no tiene pantallas en uso, así que no hay dónde registrar la falla.` };
    if (suyas.length > 1) return { texto: `${l[0].nombre} tiene ${suyas.length} pantallas. ¿En cuál falla?`, sugerencias: suyas.slice(0, 6).map(p => `Registra falla ${tipo} en ${p.idPantalla}${cola}`.replace('  ', ' ')) };
    [pantalla] = suyas;
  }
  const donde = pantalla ? pantalla.idPantalla : cuentas.join(' y ');
  const tipo = tipoDicho(texto);
  if (!tipo) return { texto: `¿Qué falla tiene ${donde}?`, sugerencias: ['Sin señal', 'Se congela', 'Pantalla negra', 'Clave o acceso', 'La aplicación no abre'].map(t => `Registra falla ${t} en ${donde}${cola}`) };
  const quien = pantalla ? `${[pantalla.nombre, pantalla.apellido].filter(Boolean).join(' ') || pantalla.nickname} (${pantalla.idPantalla})` : `Cuenta ${cuentas.join(' y ')}, todos sus clientes`;
  return proponer(usuarioId, 'registrar_falla', { fecha: todayStr(), tipo, ...(cerrada ? { solucionada: todayStr(), solucion } : {}), ...(pantalla ? { idPantalla: pantalla.idPantalla } : { cuentas }) },
    { titulo: cerrada ? 'Registrar falla solucionada' : 'Registrar falla', detalle: `${tipo} · ${quien} · hoy${solucion ? ` · ${solucion}` : ''}`, hecho: 'Falla registrada. Puedes completarla o borrarla en Fallas y Soporte.' });
}

async function prepararContacto(texto, usuarioId) {
  const tokens = nombreDe(texto);
  if (!tokens.length) return { texto: '¿A quién contactaste? Dime el nombre, el nickname o el ID.' };
  const l = await buscarClientes(tokens);
  if (!l.length) return { texto: `No encontré un cliente con "${tokens.join(' ')}".` };
  if (l.length > 1) return elegir(l, c => `Ya contacté a ${c.customerId}`);
  const { pendientes } = await tareas();
  const t = pendientes.find(p => String(p.customerId || '').trim() === l[0].customerId);
  if (!t) return { texto: `${l[0].nombre} no tiene tareas pendientes hoy.` };
  // Igual que "Marcar hecha" en Tareas de hoy
  const contactos = t.motivos.map(m => (m.tipo === 'cobrar'
    ? { idPantalla: m.idPantalla, tipo: 'cobro', canal: 'manual' }
    : { idPantalla: m.idPantalla, tipo: 'renovacion', canal: 'manual', etapa: m.etapa }));
  return proponer(usuarioId, 'marcar_contacto', { contactos },
    { titulo: 'Marcar como contactado', detalle: `${t.nombre} sale de Tareas de hoy`, hecho: `${t.nombre} quedó como contactado. Puedes deshacerlo en Tareas de hoy.` });
}

const porConfirmar = (usuarioId) => [...propuestas.values()].some(p => p.usuarioId === usuarioId && p.vence >= Date.now());
const preparar = (herramienta, texto, usuarioId) => (herramienta === 'registrar_falla' ? prepararFalla : prepararContacto)(texto, usuarioId);

const anotar = (usuario, p, estado, error = null) => BotAccion.create({
  usuarioId: usuario.id, usuarioEmail: usuario.email, herramienta: p.herramienta, detalle: p.detalle, datos: JSON.stringify(p.datos), estado, error,
});

async function resolver(id, usuario, confirmar) {
  const p = propuestas.get(id);
  if (!p || p.usuarioId !== usuario.id) return { status: 404, error: 'Esa propuesta ya no está disponible. Vuelve a pedirla.' };
  propuestas.delete(id); // antes de ejecutar: un doble toque no la guarda dos veces
  if (p.vence < Date.now()) return { status: 410, error: 'Pasaron más de 2 minutos. Vuelve a pedirla.' };
  if (!confirmar) { await anotar(usuario, p, 'cancelada'); return { texto: 'Cancelado. No se guardó nada.' }; }
  let r;
  try { r = await HERRAMIENTAS[p.herramienta](p.datos, usuario.email, usuario.id); } catch (e) { await anotar(usuario, p, 'fallida', e.message); throw e; }
  // Un contacto con varias pantallas pudo guardar una parte antes de fallar
  invalidarCache();
  if (r.error) { await anotar(usuario, p, 'fallida', r.error); return r; }
  await anotar(usuario, p, 'hecha');
  return { texto: p.hecho };
}

module.exports = { cual, preparar, proponer, porConfirmar, resolver, propuestas, VIGENCIA_MS };
