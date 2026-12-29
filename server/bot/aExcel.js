// "Pásame los vencidos en Excel": la lista se contesta como siempre y trae cómo
// bajarla completa. El navegador manda de vuelta el contexto de esa respuesta, que
// se revisa y se vuelve a consultar: las filas nunca llegan de afuera.
const { TablaCliente, Client } = require('../models');
const { daysFromNow } = require('../utils/dateUtils');
const { datos } = require('./perfiles');
const { plano } = require('./texto');

const EXCEL = /\b(?:(?:en|a|al|por|como|de|un|el|con) )*(?:(?:archivo|hoja|tabla|formato|documento)s? (?:de |en )?)?(?:excel|xlsx|hoja de calculo)\b/;
const VERBO = /^(?:(?:y|chiki|oye|hola|por favor|porfa|ahora|me|puedes|podrias|quiero|necesito)[, ]+)*(?:que )?(?:me )?(?:(?:export|descarg|sac|gener|mand|envi|pas|compart|arm|cre|prepar)[a-z]*|baj(?:a|ar|ame|armela|armelo|alo|ala|alos|alas)|haz(?:me|lo)?|dame|dar|quiero|necesito|pon(?:lo|la|los|las|me)?)\b ?/;
const SOLO_VERBO = /^(?:(?:chiki|por favor|puedes) )*(?:exporta|exportame|exportar|descarga|descargame|descargar)\b/;
const OTRO_FORMATO = /\b(pdf|(por|al) whatsapp|(al|por) correo|word)\b/;
const ANTERIOR = /^(?:(?:lo|la|los|las|eso|esa|ese|esos|esas|esto|esta|este|estos|estas|todo|todos|todas|completa|completo)(?: (?:lista|tabla|listado|clientes))?|la lista|el listado)?$/;

// null: no pide un Excel. `resto`: qué quiere en él; vacío si es lo de antes
function pideExcel(texto) {
  const t = plano(texto).replace(/[¿?¡!.,;:]/g, ' ').replace(/\s+/g, ' ').trim();
  if (/^(?:y )?(como|donde|se puede|para que|cual|que) /.test(t) || OTRO_FORMATO.test(t) || /\bmensajes?\b/.test(t)) return null;
  if (!EXCEL.test(t) && !SOLO_VERBO.test(t)) return null;
  const resto = t.replace(EXCEL, ' ').replace(/\s+/g, ' ').trim().replace(VERBO, '').replace(/^(?:(?:la|una|el|un) )?(?:lista|listado|tabla) (?:de |con )?/, '').replace(/^(?:de|con) /, '').trim();
  return { resto: ANTERIOR.test(resto) ? '' : resto };
}

// Una tabla entera ya se baja en su página, con todas sus columnas
const COMPLETAS = [
  [/^clientes( activos| registrados)?$/, 'Clientes', '/admin/clients'], [/^(ventas?|ingresos|pagos)( .*)?$/, 'Pagos', '/admin/payments'],
  [/^(equipos( vendidos)?|ventas? de equipos|equipos vendidos .*)$/, 'Venta de Equipos', '/admin/ventas-dispositivos'], [/^inventario( .*)?$/, 'Inventario Equipos', '/admin/devices'],
  [/^(recargas|costos?)( .*)?$/, 'Costo Pantalla', '/admin/costo-pantalla'], [/^gastos( .*)?$/, 'Gastos y Metas', '/admin/gastos-y-metas'], [/^(planificador|pantallas)$/, 'Planificador', '/admin/planificador'],
];
const sinArticulo = (t) => t.replace(/^(?:(?:todos|todas|los|las|el|la|mis|mi) )+/, '');
const tablaEntera = (resto) => { const x = COMPLETAS.find(([re]) => re.test(sinArticulo(resto))); return x && { nombre: x[1], a: x[2] }; };

const idDe = (f) => (f.a?.startsWith('/admin/clients/') ? decodeURIComponent(f.a.slice('/admin/clients/'.length)) : null);

// Si la lista es de clientes, cada fila lleva además lo que sirve para llamarlos
async function tablaDe(filas) {
  const base = filas.map(f => ({ titulo: f.titulo, detalle: f.detalle || '', id: idDe(f) }));
  if (!base.some(f => f.id)) return { deClientes: false, filas: base };
  const [{ clientes }, tabla, cuentas] = await Promise.all([datos(),
    TablaCliente.findAll({ attributes: ['customerId', 'movil'], raw: true }), Client.findAll({ attributes: ['customerId', 'phone'], raw: true })]);
  const txt = (v) => String(v ?? '').trim(), de = new Map(clientes.filter(c => c.id).map(c => [c.id, c]));
  const tel = new Map([...tabla.map(x => [txt(x.customerId), txt(x.movil)]), ...cuentas.filter(x => txt(x.phone)).map(x => [txt(x.customerId), txt(x.phone)])]);
  return {
    deClientes: true,
    filas: base.map((f) => {
      const c = de.get(f.id);
      return { ...f, telefono: tel.get(f.id) || '', plan: c?.planes.join(', ') || '', pantallas: c?.nPantallas || null, vence: c?.vence == null ? null : daysFromNow(c.vence), debe: c?.montoDebe || null, debeUSD: c?.montoDebeUSD || null, ciudad: c?.ciudad || '', pais: c?.pais || '' };
    }),
  };
}

module.exports = { pideExcel, tablaDe, tablaEntera };
