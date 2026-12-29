// "de esos, ¿cuáles deben?" y "ordénalos por valor": siguen con la lista de la
// respuesta anterior. No se guarda la lista: se vuelve a pedir la misma consulta
// y se le aplican los pasos en orden. Entiende los filtros de explorar.js.
const { separar } = require('./explorar');
const { plano, cop, dias, deuda, vence, recortar } = require('./texto');

const MAX_PASOS = 4;
const n = (k, uno, varios) => `${k} ${k === 1 ? uno : varios}`;
const limpio = (t) => plano(t).replace(/[¿?¡!.,;:]+(?= |$)|[¿¡]/g, '').trim();
const ESOS = '(?:esos|esas|ellos|ellas|estos|estas)(?: clientes)?';
const DE_ESOS = new RegExp(`\\b(?:de|entre) ${ESOS}\\b`);
const ORDENA = /^(?:y |ahora |chiki )*(?:orden[ae]\w*|organiza\w*|pon(?:los|las|melos|melas) en orden|acomoda\w*)\b/;
// "y los de 3 pantallas" sigue la lista; "y los vencidos" es otra pregunta
const Y_LOS = /^(?:y )?(?:solo |solamente |dejame |deja )(?:los|las|a los|a las)?\b|^y (?:los|las) (?:de|con) (?!hoy|ayer|manana|este|esta|la semana|el mes)/;
const sigueLista = (t) => { const x = limpio(t); return DE_ESOS.test(x) || ORDENA.test(x) || Y_LOS.test(x); };

const ORDENES = [
  [/\b(deb\w*|deudas?)\b/, 'por deuda', c => c.montoDebe, -1, c => deuda(c.montoDebe, c.montoDebeUSD) || 'no debe'],
  [/\b(venc\w*|fechas?|dias?)\b/, 'por vencimiento', c => c.vence ?? 1e6, 1, c => vence(c.vence)],
  [/\b(antigu\w*|tiempo|nuev\w*|recientes?|llevan?)\b/, 'por antigüedad', c => c.desde || '9999', 1, c => (c.desde ? `desde ${c.desde}` : 'sin pagos')],
  [/\bpantallas?\b/, 'por pantallas', c => c.nPantallas, -1, c => n(c.nPantallas, 'pantalla', 'pantallas')],
  [/\b(fallas?|problemas?)\b/, 'por fallas en el último año', c => c.fallas, -1, c => n(c.fallas, 'falla', 'fallas')],
  [/\b(nombres?|alfabe\w*|abecedario)\b/, 'por nombre', c => plano(c.nombre), 1, c => (c.activo ? vence(c.vence) : 'sin servicio')],
  [/\b(valor\w*|plata|dinero|pag\w*|dejan?|dejado|mejor\w*|importan\w*|total|precio|montos?)\b/, 'por lo que han pagado en total', c => c.total, -1, c => `${cop(c.total)} en total`],
];
function ordenDe(t) {
  if (!ORDENA.test(t) && !/\b(mas|menos|mejor(?:es)?|mayor(?:es)?)\b/.test(t)) return null;
  const o = ORDENES.find(([re]) => re.test(t));
  if (!o) return ORDENA.test(t) ? { dice: null } : null;
  let lado = o[3];
  if (/\b(menos|menor a mayor|ascendente|al reves|peor\w*|nuev\w*|recientes?)\b/.test(t)) lado *= -1;
  return { dice: o[1], de: o[2], lado, detalle: o[4] };
}

const idDe = (f) => (f.a?.startsWith('/admin/clients/') ? decodeURIComponent(f.a.slice('/admin/clients/'.length)) : null);
const esLista = (r) => !!r?.lista && r.filas.some(idDe);

async function deEsos(texto, { base, pasos }, consultas) {
  const r = await consultas[base.intencion](base.texto, {});
  if (!esLista(r)) return { texto: 'La respuesta anterior no era una lista de clientes. Dime qué clientes quieres ver.', sugerencias: ['¿Quién vence esta semana?', '¿Quién me debe?'] };
  const suyos = new Map();
  for (const f of r.filas) { const id = idDe(f); if (id && !suyos.has(id)) suyos.set(id, f.detalle); }
  const sinFicha = r.filas.length - r.filas.filter(idDe).length, dice = [], sobra = [];
  let l = null, detalle = null, porOrden = null, antes = 0;
  for (const paso of pasos) {
    const t = limpio(paso), orden = ordenDe(t);
    const s = await separar(orden && ORDENA.test(t) ? '' : t.replace(DE_ESOS, ' ').replace(/^(?:y |solo |solamente |dejame |deja |a |los |las |cuales |quienes |cuantos |cuantas |son |hay |me )+/, ' ').trim());
    l ||= s.clientes.filter(c => suyos.has(String(c.id)));
    antes = l.length;
    if (s.filtros.length) { l = l.filter(c => s.filtros.every(f => f.pasa(c))); dice.push(...s.filtros.map(f => f.dice)); }
    if (orden?.dice) {
      const v = orden.de;
      l = [...l].sort((a, b) => (v(a) < v(b) ? -1 : v(a) > v(b) ? 1 : 0) * orden.lado);
      porOrden = orden.dice; detalle = orden.detalle;
    }
    if (paso === pasos.at(-1) && !s.filtros.length && !orden?.dice) return { texto: ORDENA.test(t) ? 'Los puedo ordenar por lo que han pagado, la deuda, el vencimiento, las pantallas, la antigüedad, las fallas o el nombre.' : 'No entendí cómo separar esa lista. Puedo hacerlo por deuda, plan, ciudad, pantallas, medio de pago o vencimiento.', sugerencias: ['Ordénalos por valor', 'De esos, ¿cuáles deben?'], sinCambio: true };
    if (paso === pasos.at(-1)) sobra.push(...s.sinUsar);
  }
  const soloOrden = l.length === antes && ORDENA.test(limpio(pasos.at(-1))), en = porOrden ? ` Van ${porOrden}.` : '';
  const deben = dice.includes('que deben') ? deuda(l.reduce((s, c) => s + c.montoDebe, 0), l.reduce((s, c) => s + c.montoDebeUSD, 0)) : null;
  const cola = `${deben ? ` ${l.length === 1 ? 'Debe' : 'Deben'} ${deben}.` : ''}${sinFicha ? ` No incluí ${n(sinFicha, 'fila', 'filas')} sin ficha de cliente.` : ''}${sobra.length ? ` No reconocí "${sobra.join('", "')}", así que no filtré por eso.` : ''}`;
  const verDetalle = (c) => detalle?.(c) || (deben ? deuda(c.montoDebe, c.montoDebeUSD) || 'deuda sin monto' : suyos.get(String(c.id)));
  return {
    texto: `${soloOrden ? `${n(l.length, 'cliente', 'clientes')}${dice.length ? ` (${dice.join(', ')})` : ''}.${en}` : !dice.length ? `${n(l.length, 'cliente', 'clientes')}.${en}` : l.length ? `${suyos.size === 1 ? 'El cliente de esa lista cumple' : `De los ${suyos.size} clientes de esa lista, ${n(l.length, 'cumple', 'cumplen')}`}: ${dice.join(', ')}.${en}` : `Ningún cliente de esa lista cumple: ${dice.join(', ')}. Eran ${suyos.size}.`}${cola}`,
    ...recortar(l.map(c => ({ titulo: c.nombre, detalle: verDetalle(c), a: `/admin/clients/${encodeURIComponent(c.id)}` }))),
  };
}

module.exports = { MAX_PASOS, deEsos, esLista, sigueLista };
