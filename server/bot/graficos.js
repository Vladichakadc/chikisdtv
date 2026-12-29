// Lo que el panel dibuja junto a una respuesta. Aquí solo se arman los datos: el
// dibujo está en client/src/components/asistente/Grafico.jsx. Las mismas cifras
// van siempre escritas en las filas, para quien escucha o no ve el gráfico.
const { MESES, cop } = require('./texto');

const mesCorto = (ym) => MESES[Number(ym.slice(5, 7)) - 1].slice(0, 3);
const MAX_COLUMNAS = 12;

// Columnas en orden de fecha. `l`: [{ nombre, titulo, valor, marcado, parcial }]
// `series`: los nombres cuando cada fecha lleva dos barras (`valor` y `otro`)
function columnas(l, { dinero = true, series } = {}) {
  const ver = l.slice(-(series ? 6 : MAX_COLUMNAS)), max = Math.max(...ver.flatMap(x => (series ? [x.valor, x.otro] : [x.valor])));
  // Una sola columna no compara nada, y las pérdidas se leen mejor escritas
  if (ver.length < 2 || !(max > 0) || ver.some(x => !(x.valor >= 0) || (series && !(x.otro >= 0)))) return undefined;
  const [entre, nota, decimales] = !dinero ? [1, null, 0] : max >= 1e6 ? [1e6, 'En millones de pesos', 1] : [1e3, 'En miles de pesos', 0];
  const corto = (v) => (v / entre).toFixed(decimales).replace('.', ','), alto = (v) => Math.round((v / max) * 1000) / 1000;
  return {
    ...(series && { series }),
    nota: [nota, ver.length < l.length && `los últimos ${ver.length}`, ver.at(-1).parcial && 'el último va en curso'].filter(Boolean).join(', ') || undefined,
    datos: ver.map(x => ({ nombre: x.nombre, titulo: x.titulo || x.nombre, texto: dinero ? cop(x.valor) : String(x.valor), corto: corto(x.valor), alto: alto(x.valor), ...(series && { otro: { corto: corto(x.otro), alto: alto(x.otro), texto: dinero ? cop(x.otro) : String(x.otro) } }), marcado: !!x.marcado, parcial: !!x.parcial })),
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

module.exports = { columnas, conBarras, indicador, avance, mesCorto };
