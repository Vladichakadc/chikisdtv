// Formato único de todos los Excel que descarga la app: título, encabezados y
// filas con los colores de la marca (client/tailwind.config.js), y cada dato
// guardado como número o fecha de verdad para poder ordenar, filtrar y sumar.
const ExcelJS = require('exceljs');

const MARCA = {
  acento: 'FF1E293B',  // brand.accent — título
  oscuro: 'FFC2410C',  // brand.dark — encabezados (el blanco se lee bien encima)
  primario: 'FFF97316', // brand.primary — líneas
  claro: 'FFFED7AA',   // brand.light — subtítulo y totales
  franja: 'FFFFF7ED',  // filas alternas
  borde: 'FFE2E8F0',   // ui.border
  blanco: 'FFFFFFFF',
};

// Colores de estado [fondo, letra]: solo en la celda del estado, no en la fila
const ESTADOS = {
  bien: ['FFDCFCE7', 'FF15803D'],
  alerta: ['FFFEF3C7', 'FFB45309'],
  mal: ['FFFEE2E2', 'FFB91C1C'],
  marca: ['FFFFEDD5', 'FFC2410C'],
  neutro: ['FFF1F5F9', 'FF475569'],
};

const redondear = (v, decimales = 0) => {
  if (v == null || v === '' || !Number.isFinite(Number(v))) return null;
  return Number(`${Math.round(Number(`${Number(v)}e${decimales}`))}e-${decimales}`) || 0;
};

// Lleva a "YYYY-MM-DD" las formas en que un Excel trae una fecha: número de
// serie, "31-12-2026", "31/12/2026" o "2026-12-31 00:00". null si no es fecha.
function fechaISO(v) {
  if (v == null || v === '') return null;
  if (typeof v === 'number') return new Date(Math.round((v - 25569) * 86400000)).toISOString().slice(0, 10);
  const s = String(v).trim();
  let [, a, m, d] = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/) || [];
  if (!a) [, d, m, a] = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/) || [];
  if (!a) return null;
  if (Number(m) > 12) [d, m] = [m, d]; // venía mes/día/año
  const iso = `${a}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  const f = new Date(`${iso}T00:00:00Z`);
  return !isNaN(f) && f.toISOString().slice(0, 10) === iso ? iso : null;
}

// tipo de columna → formato, alineación y cómo se guarda el valor
const TIPOS = {
  texto: { formato: '@', alinear: 'left', valor: (v) => (v == null ? '' : String(v)) },
  centro: { formato: '@', alinear: 'center', valor: (v) => (v == null ? '' : String(v)) },
  entero: { formato: '#,##0', alinear: 'right', valor: (v) => redondear(v) },
  dias: { formato: '#,##0" d";-#,##0" d"', alinear: 'right', valor: (v) => redondear(v) },
  cop: { formato: '"$"#,##0;-"$"#,##0', alinear: 'right', valor: (v) => redondear(v) },
  usd: { formato: '"US$"#,##0.00;-"US$"#,##0.00', alinear: 'right', valor: (v) => redondear(v, 2) },
  tasa: { formato: '"$"#,##0.00', alinear: 'right', valor: (v) => redondear(v, 2) }, // TRM
  pct: { formato: '0.00%', alinear: 'right', valor: (v) => (v == null ? null : redondear(v / 100, 4)) }, // recibe 12.5 = 12,5 %
  fecha: {
    formato: 'dd-mm-yyyy', alinear: 'center',
    valor: (v) => { const f = fechaISO(v); return f ? new Date(`${f}T00:00:00Z`) : (v ?? null); },
  },
};

const relleno = (argb) => ({ type: 'pattern', pattern: 'solid', fgColor: { argb } });
const alinear = (horizontal) => ({ vertical: 'middle', horizontal, ...(horizontal !== 'center' && { indent: 1 }) });
const letra = (extra) => ({ name: 'Calibri', size: 11, ...extra });

/**
 * columnas: [{ titulo, ancho, tipo, valor(fila), estado?(fila) → clave de ESTADOS, total?: 'suma' | número, grupo? }]
 * `libro`: para agregar otra hoja a un archivo ya creado.
 * Las columnas con `total: 'suma'` se suman al final y siguen el filtro de Excel.
 */
function crearExcel({ libro = new ExcelJS.Workbook(), hoja, titulo, subtitulo, columnas, filas }) {
  libro.creator = 'ChikidsTV';
  libro.created = new Date();
  const ws = libro.addWorksheet(hoja);
  const n = columnas.length;
  ws.columns = columnas.map(c => ({ width: c.ancho }));

  const banda = (fila, texto, fondo, fuente, alto) => {
    ws.mergeCells(fila, 1, fila, n);
    const c = ws.getCell(fila, 1);
    c.value = texto;
    c.font = letra(fuente);
    c.fill = relleno(fondo);
    c.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    ws.getRow(fila).height = alto;
  };
  banda(1, `ChikidsTV · ${titulo}`, MARCA.acento, { size: 14, bold: true, color: { argb: MARCA.blanco } }, 28);
  banda(2, subtitulo, MARCA.claro, { size: 10, color: { argb: MARCA.acento } }, 20);

  let fila = 3;
  if (columnas.some(c => c.grupo)) {
    let desde = 0;
    for (let i = 1; i <= n; i++) {
      if (i < n && columnas[i].grupo === columnas[desde].grupo) continue;
      ws.mergeCells(fila, desde + 1, fila, i);
      const c = ws.getCell(fila, desde + 1);
      c.value = columnas[desde].grupo;
      c.font = letra({ bold: true, color: { argb: MARCA.acento } });
      c.fill = relleno(MARCA.primario);
      c.alignment = { horizontal: 'center', vertical: 'middle' };
      c.border = { left: { style: 'medium', color: { argb: MARCA.blanco } }, right: { style: 'medium', color: { argb: MARCA.blanco } } };
      desde = i;
    }
    ws.getRow(fila++).height = 20;
  }

  const enc = fila;
  columnas.forEach((col, i) => {
    const c = ws.getCell(enc, i + 1);
    c.value = col.titulo;
    c.font = letra({ bold: true, color: { argb: MARCA.blanco } });
    c.fill = relleno(MARCA.oscuro);
    c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
  });
  ws.getRow(enc).height = 24;

  filas.forEach((f, k) => {
    const fondo = relleno(k % 2 ? MARCA.franja : MARCA.blanco);
    columnas.forEach((col, i) => {
      const tipo = TIPOS[col.tipo || 'texto'];
      const c = ws.getCell(enc + 1 + k, i + 1);
      const color = ESTADOS[col.estado?.(f)];
      c.value = tipo.valor(col.valor(f));
      c.numFmt = tipo.formato;
      c.alignment = alinear(tipo.alinear);
      c.font = letra(color ? { bold: true, color: { argb: color[1] } } : { color: { argb: MARCA.acento } });
      c.fill = color ? relleno(color[0]) : fondo;
      c.border = { bottom: { style: 'thin', color: { argb: MARCA.borde } } };
    });
  });

  const ultima = enc + filas.length;
  if (filas.length && columnas.some(c => c.total != null)) {
    columnas.forEach((col, i) => {
      const tipo = TIPOS[col.tipo || 'texto'];
      const c = ws.getCell(ultima + 1, i + 1);
      if (i === 0) c.value = 'TOTAL';
      else if (col.total === 'suma') {
        const L = ws.getColumn(i + 1).letter;
        const suma = filas.reduce((s, f) => s + (tipo.valor(col.valor(f)) || 0), 0);
        c.value = { formula: `SUBTOTAL(109,${L}${enc + 1}:${L}${ultima})`, result: redondear(suma, 4) };
      } else if (col.total != null) c.value = tipo.valor(col.total);
      if (i) c.numFmt = tipo.formato;
      c.alignment = alinear(i ? tipo.alinear : 'left');
      c.font = letra({ bold: true, color: { argb: MARCA.acento } });
      c.fill = relleno(MARCA.claro);
      c.border = { top: { style: 'medium', color: { argb: MARCA.primario } } };
    });
    ws.getRow(ultima + 1).height = 20;
  }

  ws.views = [{ state: 'frozen', ySplit: enc, showGridLines: false }];
  ws.autoFilter = { from: { row: enc, column: 1 }, to: { row: ultima, column: n } };
  ws.pageSetup = { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: `${enc}:${enc}` };
  return libro;
}

async function enviarExcel(res, libro, nombre) {
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="${nombre}.xlsx"`);
  await libro.xlsx.write(res);
  res.end();
}

const fechaCorta = (iso) => iso.split('-').reverse().join('-');

module.exports = { crearExcel, enviarExcel, fechaISO, redondear, fechaCorta, MARCA };
