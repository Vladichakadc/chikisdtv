// "debe", "debiendo", "debieron" y "deuda" hablan de lo mismo. Lleva cada forma a
// su verbo para que el motor las compare: basta con enseñarle una.
const VERBOS = {
  deber: 'deb', pagar: 'pag|pagu', vender: 'vend', vencer: 'venc|venz', renovar: 'renov|renuev', cobrar: 'cobr', gastar: 'gast', ganar: 'gan', entrar: 'entr', llegar: 'lleg|llegu',
  recibir: 'recib', comprar: 'compr', cancelar: 'cancel', retirar: 'retir', perder: 'perd|pierd', quedar: 'qued', dejar: 'dej', recargar: 'recarg|recargu', costar: 'cost|cuest', valer: 'val|valg',
  fallar: 'fall', arreglar: 'arregl', solucionar: 'solucion', resolver: 'resolv|resuelv', llamar: 'llam', escribir: 'escrib', volver: 'volv|vuelv', regresar: 'regres', recuperar: 'recuper',
  bajar: 'baj', subir: 'sub', crecer: 'crec|crezc', durar: 'dur', seguir: 'segu|sigu|sig', faltar: 'falt', alcanzar: 'alcanz|alcanc', necesitar: 'necesit', facturar: 'factur', ingresar: 'ingres',
  terminar: 'termin', acabar: 'acab', atrasar: 'atras', repetir: 'repet|repit', reportar: 'report', invertir: 'invert|inviert', regalar: 'regal', ofrecer: 'ofrec|ofrezc', mejorar: 'mejor(?!$|es$)', quejar: 'quej', recomendar: 'recomend|recomiend',
};
// Sustantivos de la misma familia
const FAMILIA = { venta: 'vender', ventas: 'vender', deuda: 'deber', deudas: 'deber', ganancia: 'ganar', ganancias: 'ganar', recarga: 'recargar', recargas: 'recargar', vencimiento: 'vencer', vencimientos: 'vencer',
  renovacion: 'renovar', renovaciones: 'renovar', compra: 'comprar', compras: 'comprar', costo: 'costar', costos: 'costar', cancelacion: 'cancelar', cancelaciones: 'cancelar', retiro: 'retirar', retiros: 'retirar', perdida: 'perder', perdidas: 'perder' };
const FIN = '(?:o|a|as|an|e|es|en|i|io|amos|emos|imos|aste|iste|aron|ieron|aba|abas|aban|abamos|ia|ias|ian|iamos|ando|iendo|yendo|ad[oa]s?|id[oa]s?|ar|er|ir|are|ere|ire|aras?|aran|eras?|eran|iras?|iran|ira|iera|ieran|iese|aria|arian|eria|erian|iria|irian)(?:me|te|le|les|lo|la|los|las|nos|se)?';
const FORMAS = Object.entries(VERBOS).map(([verbo, raices]) => [verbo, new RegExp(`^(?:${raices})${FIN}$`)]);
const sabidas = new Map();
// El infinitivo, o null si no es una forma de estos verbos
function verboDe(w) {
  // Lo que ya venció no es lo que está por vencer
  if (/^venc(id[oa]s?|io|ieron)$/.test(w)) return 'vencido';
  if (!sabidas.has(w)) {
    if (sabidas.size > 5000) sabidas.clear();
    sabidas.set(w, Object.hasOwn(FAMILIA, w) ? FAMILIA[w] : FORMAS.find(([, re]) => re.test(w))?.[0] || null);
  }
  return sabidas.get(w);
}

module.exports = { VERBOS, verboDe };
