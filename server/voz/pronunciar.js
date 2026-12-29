// Lo escrito, en palabras: la voz lee mejor "un millón de pesos" que "1.000.000
// pesos". Los puntos separan miles y la coma, decimales, como en Colombia.
const UNIDADES = ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve',
  'veinte', 'veintiuno', 'veintidós', 'veintitrés', 'veinticuatro', 'veinticinco', 'veintiséis', 'veintisiete', 'veintiocho', 'veintinueve'];
const DECENAS = ['', '', '', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa'];
const CIENTOS = ['', 'ciento', 'doscientos', 'trescientos', 'cuatrocientos', 'quinientos', 'seiscientos', 'setecientos', 'ochocientos', 'novecientos'];

// "veintiuno" delante de algo es "veintiún": veintiún mil
const corto = (t) => t.replace(/veintiuno$/, 'veintiún').replace(/uno$/, 'un');
function enPalabras(n) {
  if (n < 30) return UNIDADES[n];
  if (n < 100) return DECENAS[Math.floor(n / 10)] + (n % 10 ? ` y ${UNIDADES[n % 10]}` : '');
  if (n === 100) return 'cien';
  if (n < 1000) return CIENTOS[Math.floor(n / 100)] + (n % 100 ? ` ${enPalabras(n % 100)}` : '');
  const [base, uno, varios] = n < 1e6 ? [1000, 'mil', 'mil'] : [1e6, 'un millón', 'millones'];
  const k = Math.floor(n / base), resto = n % base;
  return (k === 1 ? uno : `${corto(enPalabras(k))} ${varios}`) + (resto ? ` ${enPalabras(resto)}` : '');
}

const FEMENINAS = /^(?:pantallas?|cuentas?|ventas?|bajas?|fallas?|recargas?|renovaci|activaci|veces|vez|personas?|semanas?|horas?|deudas?|preguntas?|ciudades?|cortes[ií]as?|licencias?|tareas?|copias?|letras?|m[aá]s? personas)/i;
// Con lo que sigue: "1 cliente" → un cliente, "21 pantallas" → veintiuna pantallas
function conLoQueSigue(n, sigue) {
  let t = enPalabras(n);
  if (!sigue || /^(?:de|y|a|al|o|por|en)$/i.test(sigue)) return t;
  if (FEMENINAS.test(sigue)) return t.replace(/uno$/, 'una').replace(/cientos\b/g, 'cientas').replace(/quinientos/g, 'quinientas');
  t = corto(t);
  return n >= 1e6 && n % 1e6 === 0 ? `${t} de` : t;
}
const cifraACifra = (t) => [...t.replace(/\D/g, '')].map(d => UNIDADES[d]).join(' ');

const pronunciar = (texto) => String(texto ?? '')
  // Teléfonos y códigos largos, uno por uno
  .replace(/\+?\d[\d ]{8,}\d|\b\d{8,}\b/g, cifraACifra)
  .replace(/\b(\d{1,2}):(\d{2})(?: ?([ap])\. ?m\.)?/gi, (_, h, m, x) => `${h} y ${Number(m)}${x ? (x.toLowerCase() === 'a' ? ' de la mañana' : Number(h) < 7 || Number(h) === 12 ? ' de la tarde' : ' de la noche') : ''}`.replace(' y 0', ' en punto'))
  .replace(/%/g, ' por ciento')
  // "M001" se dice "eme uno"; así también "V12"
  .replace(/\b([A-Z]{1,3})-?0*(\d+)\b/g, (_, l, n) => `${[...l].join(' ')} ${n}`)
  .replace(/(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d+))?(?:( +)([a-záéíóúñ]+))?/gi, (todo, n, dec, esp, sigue) => {
    const v = Number(n.replace(/\./g, ''));
    if (v >= 1e12) return cifraACifra(n) + (esp ? esp + sigue : '');
    const cola = esp ? ` ${sigue}` : '';
    return dec && Number(dec) ? `${enPalabras(v)} coma ${/^0/.test(dec) ? cifraACifra(dec) : enPalabras(Number(dec))}${cola}` : conLoQueSigue(v, sigue) + cola;
  })
  .replace(/\s+/g, ' ').trim();

module.exports = { enPalabras, pronunciar };
