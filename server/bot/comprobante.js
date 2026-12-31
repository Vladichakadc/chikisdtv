// "Genérame el comprobante de pago de Fierro con la última activa": dice de qué
// pantalla es y el navegador abre el mismo comprobante del Planificador
// (ComprobanteModal.jsx), donde la persona lo revisa y lo envía. Aquí no se lee ni
// se manda el usuario de la cuenta: ese lo pide la página, con su propio registro.
const { nombreCompleto } = require('../services/fallasCuenta');
const { filasPlanificador } = require('../services/filasPlanificador');
const { esLibre } = require('../services/servicioClientes');
const { calcDias, varianteDe } = require('../utils/planificadorAlerta');
const { buscarUltimosPagos } = require('../utils/ultimosPagos');
const { buscarClientes } = require('./clientes');
const { nombreDe, porCodigo } = require('./entidades');
const { cop, palabras, plano, ruta, vence } = require('./texto');

const txt = (v) => String(v ?? '').trim();
const COSA = /\b(comprobantes?|recibos? (de (pago|la|su|el)|para|a)|(el|un|su|los|del?) recibos?)\b/;
const PIDE = /\b(gener|gen[ei]r|haz|hac|sac|cre|arm|prepar|elabor|redact|envi|mand|pas|compart|muestr|mostr|abr|ver|busc|quier|necesit|dame|dar|reenvi|imprim|descarg)\w*\b/;
const VOCABULARIO = new Set('comprobante comprobantes recibo recibos pago pagos ultima ultimo ultimas ultimos activa activo activas activos vigente vigentes reciente recientes nombre todas todos cuenta cuentas pantalla pantallas servicio plan whatsapp wasap renovacion activacion factura imagen foto el ella generar generame genera genere sacar sacame saca hacer hazme haz mandar mandale enviale envia enviar pasale dar dame ver abre abrir muestrame necesito quiero crear crea creame armar armame prepara preparame solo solamente tenga tiene esta este favor por'.split(' '));

const sobra = (w) => VOCABULARIO.has(w) || new RegExp(`^${PIDE.source}$`).test(w);

// No es pedirlo: preguntar a quién se le mandó, o un cliente que avisa que ya pagó
function pideComprobante(texto) {
  const t = plano(texto).replace(/[¿?¡!.,;:]+/g, ' ').replace(/ +/g, ' ').trim();
  if (!COSA.test(t) || /\b(a quien(es)?|quien(es)?|cuant[oa]s?|cuando|donde|como|por que|para que|que es)\b/.test(t)) return false;
  if (/\b(ya|me|te|les?) (mand[oe]|envi[oe]|pas[oe]|hice|hizo|llego|adjunt\w*)\b|\b(mande|envie|adjunto) (el|un|mi)\b|\b(mensajes?|recordatorios?|contactos?)\b/.test(t)) return false;
  return PIDE.test(t) || /^(y )?(el )?(comprobante|recibo)\b/.test(t);
}

const TODAS = /\b(todas|todos)\b/;
const pedir = (c) => `Genera el comprobante de ${[c.nombre || c.nicknames?.[0], c.customerId].filter(Boolean).join(' ')}`;
const deQuien = async (texto) => {
  const letras = nombreDe(texto).filter(w => !sobra(w));
  if (letras.length) return { letras, lista: await buscarClientes(letras) };
  // Un nombre igual a una palabra común ("Rosa") no se quita si es de un cliente
  const propias = palabras(plano(texto)).filter(w => !sobra(w) && w.length > 2), lista = [];
  for (const w of propias) for (const c of await buscarClientes([w], { completas: true })) if (!lista.some(x => x.customerId === c.customerId)) lista.push(c);
  return { letras: [], lista };
};

async function comprobante(texto, { clienteId } = {}) {
  const todas = await filasPlanificador(['idPantalla', 'cuentaId', 'customerId', 'nombre', 'apellido', 'nickname', 'pantallas', 'inicioReal', 'duracionReal', 'cortesia', 'alertaReal', 'debe']);
  const usadas = todas.filter(p => !esLibre(p.nickname) && txt(p.nickname)).map(p => ({ ...p, dias: calcDias(p.duracionReal) }));
  const [pantalla] = porCodigo(palabras(plano(texto)), usadas, p => p.idPantalla);
  let lista, letras = [];
  if (pantalla) lista = [{ customerId: txt(pantalla.customerId), nombre: nombreCompleto(pantalla) }];
  else ({ letras, lista } = await deQuien(texto));
  // Si dijo un nombre que no está, nunca se usa el cliente del que se venía hablando
  if (!lista.length && letras.length) return { texto: `No encontré un cliente con "${letras.join(' ')}". Revisa cómo está escrito.` };
  if (!lista.length && clienteId) lista = [{ customerId: clienteId }];
  if (!lista.length) return { texto: '¿De quién es el comprobante? Dime el nombre del cliente.' };
  if (lista.length > 1) return { texto: `Hay ${lista.length} clientes que coinciden. ¿De cuál?`, sugerencias: lista.slice(0, 5).map(pedir) };

  const id = lista[0].customerId, filas = pantalla ? [pantalla] : usadas.filter(p => txt(p.customerId) === id);
  const quien = nombreCompleto(filas[0] || {}) || lista[0].nombre || `El cliente ${id}`, enlaces = id ? [{ texto: 'Abrir ficha completa', a: ruta(id) }] : undefined;
  if (!filas.length) return { texto: `${quien} no tiene pantallas en el Planificador, así que no puedo armar su comprobante. Sus pagos anteriores están en su ficha.`, enlaces, clienteId: id };

  // La última: la activa que se pagó más recientemente; si no hay, la vencida más reciente
  const pagos = await buscarUltimosPagos(filas), pagoDe = (p) => pagos.get(p.idPantalla) || null;
  const activas = filas.filter(p => p.dias == null || p.dias >= 0), entre = activas.length ? activas : filas;
  const orden = (p) => `${txt(pagoDe(p)?.fecha).slice(0, 10) || '0000'}|${txt(p.inicioReal).slice(0, 10)}|${txt(p.duracionReal).slice(0, 10)}`;
  const f = [...entre].sort((a, b) => orden(b).localeCompare(orden(a)))[0], pago = pagoDe(f), varias = TODAS.test(plano(texto)) && entre.length > 1;
  const cuenta = f.nickname || f.idPantalla, otras = entre.length - 1;
  const que = pago ? `${pago.tipoPlan ? `${txt(pago.tipoPlan)}, ` : ''}${cop(pago.precioVenta)}${pago.fecha ? ` pagados el ${txt(pago.fecha).slice(0, 10)}` : ''}` : 'sin un pago registrado: sale con los datos de su servicio, sin valor';
  return {
    texto: `Listo: el comprobante de ${quien}${varias ? `, con sus ${entre.length} cuentas ${activas.length ? 'activas' : 'vencidas'}` : `, de ${pantalla ? 'la cuenta' : activas.length ? otras ? 'su última cuenta activa' : 'su cuenta activa' : 'su última cuenta'} ${cuenta} (${que})`}. ${f.dias == null ? '' : `${f.dias < 0 ? 'Ojo: ya venció, sale como aviso de vencimiento' : `${vence(f.dias)[0].toUpperCase()}${vence(f.dias).slice(1)}`}. `}Revísalo y envíalo tú.`,
    comprobante: {
      soloEsta: !varias, cliente: quien,
      row: { idPantalla: f.idPantalla, cuentaId: f.cuentaId, customerId: id || null, nombre: f.nombre, apellido: f.apellido, nickname: f.nickname, pantallas: f.pantallas, inicioReal: f.inicioReal, duracionReal: f.duracionReal, cortesia: f.cortesia, estadoReal: f.cortesia ? 'CORTESIA' : ({ vencido: 'VENCIDO', alerta: 'ALERTA' }[varianteDe(f)] || 'VIGENTE'), debe: !!f.debe },
    },
    enlaces, clienteId: id, sugerencias: !varias && otras > 0 && !pantalla ? [`Genera el comprobante de ${id} con todas sus cuentas activas`] : undefined,
  };
}

module.exports = { comprobante, pideComprobante };
