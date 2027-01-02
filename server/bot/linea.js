// De qué línea del negocio habla la pregunta: licencias, equipos o las dos. Sin
// decirlo se suman las dos, como abren las páginas.
const { planDe } = require('./entidades');
const { plano } = require('./texto');

const EQUIPOS = /\b(equipos?|dispositivos?|aparatos?|fire ?(tv|stick)|tv ?box|onn|xiaomi)\b/, LICENCIAS = /\b(licencias?|suscripci\w*|renovaci\w*|activaci\w*)\b/;
function lineaDe(texto) {
  const t = plano(texto), equipos = EQUIPOS.test(t), licencias = LICENCIAS.test(t) || !!planDe(texto);
  return equipos === licencias ? 'todas' : equipos ? 'equipos' : 'licencias';
}
const POR = { todas: 'por licencias y equipos', licencias: 'por licencias', equipos: 'por equipos' };
const PAGOS_DE = { todas: 'pagos', licencias: 'pagos de licencias', equipos: 'ventas de equipos' };

module.exports = { lineaDe, POR, PAGOS_DE };
