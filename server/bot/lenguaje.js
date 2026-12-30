// Corrige cómo se escribe en el chat antes de entender la pregunta: "q" → que,
// "vensen" → vencen, "pantayas" → pantallas. Los nombres de clientes no se tocan.
const { INTENCIONES } = require('./intenciones');
const { TIPOS_FALLA } = require('../utils/catalogoFallas');
const { jerga } = require('./mensajeCliente');
const { MESES, plano, palabras } = require('./texto');
const { verboDe } = require('./verbos');
const CORRIENTES = new Set(require('./corrientes'));

const ABREVIADAS = {
  q: 'que', k: 'que', ke: 'que', qe: 'que', xq: 'por que', pq: 'por que', porque: 'por que', pa: 'para', x: 'por', d: 'de', tb: 'tambien', bn: 'bien',
  cto: 'cuanto', cta: 'cuenta', ctas: 'cuentas', msj: 'mensaje', wsp: 'whatsapp', app: 'aplicacion', aplicativo: 'aplicacion',
  hoi: 'hoy', aora: 'ahora', oy: 'hoy', usuarios: 'clientes', personas: 'clientes', gente: 'clientes', dinero: 'plata', platica: 'plata', lucas: 'plata',
};
// "vensen", "bencen" y "vencen" suenan igual
const sonido = (w) => w.replace(/h/g, '').replace(/ll/g, 'y').replace(/v/g, 'b').replace(/qu(?=[ei])/g, 'k').replace(/c(?=[ei])/g, 's').replace(/[cq]/g, 'k').replace(/z/g, 's').replace(/g(?=[ei])/g, 'j').replace(/(.)\1/g, '$1');

// Un solo cambio entre las dos: letra de más, de menos, distinta o invertida
function parecida(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0;
  while (i < a.length && a[i] === b[i]) i++;
  while (j < Math.min(a.length, b.length) - i && a.at(-1 - j) === b.at(-1 - j)) j++;
  const x = a.slice(i, a.length - j), y = b.slice(i, b.length - j);
  return (x.length <= 1 && y.length <= 1) || (x.length === 2 && y.length === 2 && x[0] === y[1] && x[1] === y[0]);
}

// Como cuentan una falla (sintomas.js)
const FALLAS = 'empezo empezaron comenzo pegado pegada traba trabado borroso borrosa mudo atrasado atrasada coincide prende enciende calienta caliente lento lenta control bloqueada bloqueo bloqueado expirado expirada logo cuadritos actualizar instalar cierra cerro salen abren cargan cargando reinicia apaga conecta detecta soporte bodega proveedor margen utilidad dolar referencia recarga recargas suscripcion suscripciones copia copias cambio cambios cambiaron modifico edito contacte contactamos escribimos recordatorio recordatorios comprobante respondio respondieron acepto oferta ofertas ofreci ofrecimos duran duraron causa causas demora demoramos ticket promedio dolares respaldo consulto internet cable pilas corta cortando';
const EXTRAS = 'conexion configurar configuro emparejar emparejo vincular sincronizar vendida vendidas vendidos marchando consigno consignaron transfirio transfirieron deposito depositaron giro giraron abono abonaron cumple cumplen huecos lata guerra cortado cortada actualizacion actualizaciones automaticas desinstalar desactivar comprobante consignacion transferencia televisor ganado solucion causa causas recurrente recurrentes adelantado riesgo dependo afectados devolvieron debe deben vence vencen vencio vencido pago pagos pagar renovar renovo cliente cuenta cuentas error registra registrar falla fallas llame contacte semana manana ayer quincena anterior pasado cuando cuanto quien quienes como donde porque telefono equipo garantia vende venden vendio vendieron vendimos gano ganaron tiempo partido pasada proxima siguiente entrante viene quincena viven ciudad pais canal canales redes traen llegan llegaron compraron revendedores investiga analiza patron comun';
const VOCABULARIO = new Set([...Object.values(INTENCIONES).flat(), ...TIPOS_FALLA, EXTRAS, FALLAS, MESES.join(' ')].flatMap(palabras));
const LARGAS = [...VOCABULARIO].filter(w => w.length >= 5);
const POR_SONIDO = new Map([...VOCABULARIO].filter(w => w.length >= 4).map(w => [sonido(w), w]));

// `nombres`: palabras de los nombres de clientes; ganan sobre la corrección
function corregir(texto, nombres = new Set()) {
  return plano(texto).replace(/[a-z0-9ñ-]+/g, (w) => {
    if (ABREVIADAS[w]) return ABREVIADAS[w];
    if (!nombres.has(w) && jerga(w)) return jerga(w);
    if (VOCABULARIO.has(w) || CORRIENTES.has(w) || verboDe(w) || nombres.has(w) || w.length < 4 || /\d/.test(w)) return w;
    // "aparato" está bien escrito aunque solo se le haya enseñado "aparatos"
    if (VOCABULARIO.has(`${w}s`) || VOCABULARIO.has(`${w}es`) || VOCABULARIO.has(w.replace(/e?s$/, ''))) return w;
    if (POR_SONIDO.has(sonido(w))) return POR_SONIDO.get(sonido(w));
    // Un género ("pasada", "pasado"), un plural o un tiempo verbal no es un error de escritura
    return w.length >= 6 ? LARGAS.find(v => v[0] === w[0] && v.slice(0, -1) !== w.slice(0, -1) && parecida(w, v)) || w : w;
  });
}

module.exports = { VOCABULARIO, corregir, parecida, sonido };
