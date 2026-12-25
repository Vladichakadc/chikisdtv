// Ofertas de regreso: qué se le ofreció a quien se fue y si volvió.
// Volvió = hizo un pago (no cortesía) el día de la oferta o después. El regreso
// se le cuenta solo a la última oferta hecha antes de ese pago. Que haya
// vuelto después de la oferta no prueba que fuera por ella.
const pct = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : null);
const recientes = (a, b) => b.fecha.localeCompare(a.fecha) || b.id - a.id;

function estadoOferta(o, ganadora, fechaRegreso, hoy) {
  if (o === ganadora) return 'volvio';
  if (fechaRegreso && o.fecha > fechaRegreso) return 'ya_habia_vuelto';
  if (o.respuesta) return o.respuesta;
  return o.validaHasta && o.validaHasta >= hoy ? 'esperando' : 'sin_respuesta';
}

// Agrega a cada baja sus ofertas, de la más reciente a la más antigua
function unirOfertas(candidatos, ofertas, hoy) {
  const porBaja = new Map();
  for (const o of ofertas) porBaja.set(o.idBaja, [...(porBaja.get(o.idBaja) || []), o]);
  return candidatos.map(c => {
    const lista = (porBaja.get(c.idBaja) || []).sort(recientes);
    const ganadora = c.fechaRegreso ? lista.find(o => o.fecha <= c.fechaRegreso) : undefined;
    return { ...c, ofertas: lista.map(o => ({ ...o, estado: estadoOferta(o, ganadora, c.fechaRegreso, hoy) })) };
  });
}

// Cada cliente cuenta una vez, aunque tenga varias bajas u ofertas: si volvió,
// con la oferta que lo trajo; si no, con la última que se le hizo. No entran
// las ofertas hechas a quien ya había vuelto: no había nada que recuperar.
function resumenOfertas(candidatos) {
  const clientes = new Map();
  for (const c of candidatos) for (const o of c.ofertas) {
    if (o.estado === 'ya_habia_vuelto') continue;
    const clave = c.customerId || c.idBaja;
    const actual = clientes.get(clave);
    const mejora = !actual || (o.estado === 'volvio') - (actual.estado === 'volvio') || recientes(actual, o);
    if (mejora > 0) clientes.set(clave, { ...o, valorRegreso: c.valorRegreso });
  }
  const lista = [...clientes.values()];
  const contar = (l) => {
    const volvieron = l.filter(o => o.estado === 'volvio');
    return { clientes: l.length, volvieron: volvieron.length, pct: pct(volvieron.length, l.length), valor: volvieron.reduce((s, o) => s + (o.valorRegreso || 0), 0) };
  };
  const descuentos = [...new Set(lista.map(o => o.descuento ?? null))].sort((a, b) => (b ?? -1) - (a ?? -1));
  return {
    ...contar(lista),
    esperando: lista.filter(o => ['esperando', 'interesado'].includes(o.estado)).length,
    porDescuento: descuentos.map(d => ({ descuento: d, ...contar(lista.filter(o => (o.descuento ?? null) === d)) })),
  };
}

module.exports = { unirOfertas, resumenOfertas };
