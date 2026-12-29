// Lo que el panel dibuja junto a una respuesta. Aquí solo se arman los datos: el
// dibujo está en client/src/components/asistente/Grafico.jsx. Las mismas cifras
// van siempre escritas en las filas, para quien escucha o no ve el gráfico.
const { MESES, cop } = require('./texto');

const mesCorto = (ym) => MESES[Number(ym.slice(5, 7)) - 1].slice(0, 3);
const MAX_COLUMNAS = 12;

// Columnas en orden de fecha. `l`: [{ nombre, titulo, valor, marcado, parcial }]
function columnas(l, { dinero = true } = {}) {
  const ver = l.slice(-MAX_COLUMNAS), max = Math.max(...ver.map(x => x.valor));
  // Una sola columna no compara nada, y las pérdidas se leen mejor escritas
  if (ver.length < 2 || !(max > 0) || ver.some(x => !(x.valor >= 0))) return undefined;
  const [entre, nota, decimales] = !dinero ? [1, null, 0] : max >= 1e6 ? [1e6, 'En millones de pesos', 1] : [1e3, 'En miles de pesos', 0];
  return {
    nota: [nota, ver.length < l.length && `los últimos ${ver.length}`, ver.at(-1).parcial && 'el último va en curso'].filter(Boolean).join(', ') || undefined,
    datos: ver.map(x => ({ nombre: x.nombre, titulo: x.titulo || x.nombre, texto: dinero ? cop(x.valor) : String(x.valor), corto: (x.valor / entre).toFixed(decimales).replace('.', ','), alto: Math.round((x.valor / max) * 1000) / 1000, marcado: !!x.marcado, parcial: !!x.parcial })),
  };
}

// Una barra debajo de cada fila, para comparar categorías
function conBarras(filas, valores) {
  const max = Math.max(...valores);
  if (filas.length < 2 || !(max > 0) || valores.some(v => !(v >= 0))) return filas;
  return filas.map((f, i) => ({ ...f, barra: Math.round((valores[i] / max) * 1000) / 1000 }));
}

// Cuánto cambió. `buena`: si subir es bueno (ventas) o malo (bajas, fallas)
function indicador(titulo, valor, antes, frente, { dinero = true, subirEsBueno = true } = {}) {
  const pct = antes > 0 ? Math.abs((valor - antes) / antes) * 100 : null;
  return { titulo, valor: dinero ? cop(valor) : String(valor), frente, ...(pct != null && valor !== antes && { cambio: `${(Math.round(pct * 10) / 10).toLocaleString('es-CO')}%`, sube: valor > antes, buena: (valor > antes) === subirEsBueno }) };
}

const avance = (valor, meta) => ({ parte: Math.max(0, Math.min(1, Math.round((valor / meta) * 1000) / 1000)), meta: cop(meta), falta: valor >= meta ? null : cop(meta - valor) });

// "hazme una gráfica de las ventas del año" → "ventas del año"
const PIDE = /\b(?:(?:haz|hazme|haceme|muestra\w*|dame|quiero|ver|crea\w*|arma\w*|genera\w*|pon\w*|dibuja\w*|me haces|puedes hacer(?:me)?) )*(?:(?:en|con|un|una|el|la|unas|unos) )*grafic[oa]s?(?: de (?:barras|columnas))?(?: (?:de|del|con|sobre|para))?\b/;
function sinGrafica(texto) {
  if (!PIDE.test(texto)) return null;
  return texto.replace(PIDE, ' ').replace(/[¿?¡!.]/g, ' ').replace(/\s+/g, ' ').trim().replace(/^(?:las?|el|los?|mis|eso|esto|por favor)(?: |$)/, '').trim();
}

module.exports = { columnas, conBarras, indicador, avance, mesCorto, sinGrafica };
