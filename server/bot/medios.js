const { medioNormal } = require('../services/analisisPagos');
const { plano } = require('./texto');

// El medio que nombró, aunque en ese período no haya entrado nada por ahí
function medioDicho(t, pagos) {
  const medios = [...new Set([...pagos.map(v => medioNormal(v.medioPago)), 'Nequi', 'Daviplata', 'Bancolombia', 'PayPal', 'Western Union'])].filter(m => m !== 'Sin registrar');
  return medios.find(m => new RegExp(`\\b${plano(m).replace(/[^a-z0-9 ]/g, '.')}\\b`).test(t)) || null;
}

module.exports = { medioDicho };
