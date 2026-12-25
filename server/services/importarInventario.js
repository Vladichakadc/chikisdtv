// Carga del inventario de equipos desde un Excel subido en la app. Módulo sin
// base de datos: lee el archivo y lo compara con los registros actuales.
// Formato: el de order_inventario2026.xlsx (columnas por posición, primera fila
// de encabezados).
const XLSX = require('xlsx');
const { fechaValida, errorCantidadInventario } = require('../utils/validaciones');

const MAX_FILAS = 2000;

class ExcelInvalido extends Error {}

const COLUMNAS = [
  ['idInventario', 'ID', 'texto'],
  ['fechaCompra', 'Fecha de compra', 'fecha'],
  ['descripcion', 'Referencia', 'texto'],
  ['proveedor', 'Proveedor', 'texto'],
  ['serie', 'Serie', 'texto'],
  ['costoUnitarioUSD', 'Costo unitario USD', 'numero'],
  ['envioUSD', 'Envío USD', 'numero'],
  ['impuestosUSD', 'Impuestos USD', 'numero'],
  ['transporteCOP', 'Transporte COP', 'numero'],
  ['cantidad', 'Cantidad', 'numero'],
  ['totalUSD', 'Total USD', 'numero'],
  ['trm', 'TRM', 'numero'],
  ['costoUniCOP', 'Costo unitario COP', 'numero'],
  // Costo total, utilidad y ganancia se ignoran: los calcula el servidor
  null,
  null,
  ['precioSugerido', 'Precio sugerido', 'numero'],
  null,
  ['estado', 'Estado', 'texto'],
];

const clave = (v) => String(v ?? '').trim().toLowerCase();

// Celda → valor. undefined = vacía; lanza un mensaje si el dato no es del tipo esperado
function convertir(celda, tipo, nombre) {
  const texto = String(celda ?? '').trim();
  if (!texto) return undefined;
  if (tipo === 'numero') {
    const n = Number(celda);
    if (!Number.isFinite(n) || n < 0) throw new ExcelInvalido(`${nombre}: "${texto}" no es un número válido`);
    return n;
  }
  if (tipo === 'fecha') {
    const p = typeof celda === 'number' ? XLSX.SSF.parse_date_code(celda) : null;
    const fecha = p ? [p.y, String(p.m).padStart(2, '0'), String(p.d).padStart(2, '0')].join('-') : texto;
    if (!fechaValida(fecha)) throw new ExcelInvalido(`${nombre}: "${texto}" no es una fecha válida`);
    return fecha;
  }
  return texto;
}

// Buffer → [{ fila, datos, errores }] con el número de fila que se ve en Excel
function leerFilas(buffer) {
  const esXlsx = buffer.subarray(0, 2).toString('latin1') === 'PK';
  const esXls = buffer.subarray(0, 4).toString('hex') === 'd0cf11e0';
  if (!esXlsx && !esXls) throw new ExcelInvalido('El archivo no es un Excel (.xlsx o .xls)');
  let raw;
  try {
    const wb = XLSX.read(buffer, { type: 'buffer', sheetRows: MAX_FILAS + 2 });
    raw = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, range: 0, blankrows: true });
  } catch {
    throw new ExcelInvalido('No se pudo leer el archivo: está dañado o protegido con contraseña');
  }
  if (String(raw[0]?.[0] ?? '').startsWith('ChikidsTV ·')) {
    throw new ExcelInvalido('Ese archivo es el reporte que descarga la app. Sube el Excel de compra, con los equipos desde la segunda fila');
  }
  if (raw.length > MAX_FILAS + 1) throw new ExcelInvalido(`Máximo ${MAX_FILAS} filas por archivo`);

  const filas = [];
  raw.slice(1).forEach((row, i) => {
    if (!row || !row.some(c => String(c ?? '').trim())) return;
    const datos = {};
    const errores = [];
    COLUMNAS.forEach((col, j) => {
      if (!col) return;
      const [campo, nombre, tipo] = col;
      try {
        const v = convertir(row[j], tipo, nombre);
        if (v !== undefined) datos[campo] = v;
      } catch (e) {
        errores.push(e.message);
      }
    });
    filas.push({ fila: i + 2, datos, errores });
  });
  if (!filas.length) throw new ExcelInvalido('El archivo no tiene equipos: la primera hoja está vacía');
  return filas;
}

const igual = (a, b) => (typeof a === 'number'
  ? b != null && Math.abs(a - Number(b)) < 0.005
  : String(a) === String(b ?? '').trim());

// Compara las filas con el inventario actual, sin escribir nada. Una celda
// vacía no borra el dato que ya existe.
function analizar(filas, existentes) {
  const porId = new Map(existentes.map(e => [clave(e.idInventario), e]));
  const duenoSerie = new Map(existentes.filter(e => clave(e.serie)).map(e => [clave(e.serie), clave(e.idInventario)]));
  const idsVistos = new Set();
  const seriesVistas = new Set();
  const nuevos = []; const cambios = []; const errores = [];
  let sinCambio = 0;

  for (const { fila, datos, errores: propios } of filas) {
    const lista = [...propios];
    const id = clave(datos.idInventario);
    const serie = clave(datos.serie);
    const actual = porId.get(id);
    if (!id) lista.push('Falta el ID');
    else if (idsVistos.has(id)) lista.push(`El ID "${datos.idInventario}" está repetido en el archivo`);
    if (id && !actual && !datos.descripcion) lista.push('Falta la referencia');
    if (serie && seriesVistas.has(serie)) lista.push(`La serie "${datos.serie}" está repetida en el archivo`);
    else if (serie && duenoSerie.has(serie) && duenoSerie.get(serie) !== id) {
      lista.push(`La serie "${datos.serie}" ya pertenece al equipo ${porId.get(duenoSerie.get(serie)).idInventario}`);
    }
    if (datos.cantidad !== undefined && !(actual && igual(datos.cantidad, actual.cantidad))) {
      const e = errorCantidadInventario(datos.cantidad);
      if (e) lista.push(e);
    }
    if (id) idsVistos.add(id);
    if (serie) seriesVistas.add(serie);
    if (lista.length) { errores.push({ fila, mensajes: lista }); continue; }

    if (!actual) { nuevos.push(datos); continue; }
    const campos = COLUMNAS
      .filter(c => c && c[0] !== 'idInventario' && datos[c[0]] !== undefined && !igual(datos[c[0]], actual[c[0]]))
      .map(([campo, nombre]) => ({ campo, nombre, antes: actual[campo] ?? null, despues: datos[campo] }));
    if (campos.length) cambios.push({ idInventario: actual.idInventario, descripcion: actual.descripcion, campos });
    else sinCambio += 1;
  }

  const fueraDelArchivo = existentes.filter(e => !idsVistos.has(clave(e.idInventario))).length;
  return { nuevos, cambios, sinCambio, fueraDelArchivo, errores };
}

module.exports = { leerFilas, analizar, ExcelInvalido };
