const express = require('express');
const router = express.Router();
const path = require('path');
const XLSX = require('xlsx');
const multer = require('multer');
const { Op } = require('sequelize');
const sequelize = require('../../config/database');
const { InventarioEquipo, VentaEquipo, CostoPantalla } = require('../../models');
const asyncHandler = require('../../middleware/asyncHandler');
const { MAX_CANTIDAD_INVENTARIO: MAX_LOTE, errorCantidadInventario } = require('../../utils/validaciones');
const { leerExcelOrigen, autoImportarSiDisponible } = require('../../utils/excelOrigen');
const { leerFilas, analizar, ExcelInvalido } = require('../../services/importarInventario');

const MAX_MB = 5;
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_MB * 1024 * 1024, files: 1 } });

function excelSerial(n) {
  if (typeof n !== 'number') return n || null;
  return new Date(Date.UTC(1899, 11, 30) + n * 86400000).toISOString().split('T')[0];
}

const num = (v) => (v != null && v !== '' ? Number(v) : null);
const str = (v) => {
  const s = (v ?? '').toString().trim();
  return s || null;
};

// Carga inicial en local: llena la tabla vacía desde Tablas/order_inventario2026.xlsx.
async function importInventario() {
  const filePath = path.join(__dirname, '../../../Tablas/order_inventario2026.xlsx');
  const wb = leerExcelOrigen(filePath);
  const ws = wb.Sheets[wb.SheetNames[0]];
  const raw = XLSX.utils.sheet_to_json(ws, { header: 1 });
  const records = raw.slice(1)
    .filter(row => row[0])
    .map(row => ({
      idInventario:     String(row[0]).trim(),
      fechaCompra:      excelSerial(row[1]),
      descripcion:      str(row[2]),
      proveedor:        str(row[3]),
      serie:            str(row[4]),
      costoUnitarioUSD: num(row[5]),
      envioUSD:         num(row[6]),
      impuestosUSD:     num(row[7]),
      transporteCOP:    num(row[8]),
      cantidad:         num(row[9]),
      totalUSD:         num(row[10]),
      trm:              num(row[11]),
      costoUniCOP:      num(row[12]),
      costoTotalCOP:    num(row[13]),
      // El Excel trae la utilidad como fracción (0.1818…) — se guarda como porcentaje
      utilidadPct:      row[14] != null && row[14] !== '' ? Number((Number(row[14]) * 100).toFixed(2)) : null,
      precioSugerido:   num(row[15]),
      ganancia:         num(row[16]),
      estado:           str(row[17]) || 'En Bodega',
    }));

  await InventarioEquipo.bulkCreate(records);
  return records.length;
}

// GET /inventario-equipos — lista el inventario físico con su venta asociada
// (serie ↔ VentaEquipo.serial); auto-importa desde el Excel si la tabla está vacía.
router.get('/inventario-equipos', asyncHandler(async (_req, res) => {
  const count = await InventarioEquipo.count();
  if (count === 0) await autoImportarSiDisponible(importInventario);
  const items = await InventarioEquipo.findAll({
    include: [{
      model: VentaEquipo,
      as: 'venta',
      attributes: ['idVM', 'customerId', 'nombre', 'apellido', 'nickname', 'fecha', 'precioVenta'],
    }],
    order: [['idInventario', 'ASC']],
  });
  res.json(items);
}));

// POST /inventario-equipos/excel — carga desde un Excel subido por el usuario.
// Sin `aplicar` solo devuelve la vista previa. Con `aplicar=1` agrega los
// equipos nuevos y, si llega `actualizar=1`, también los cambios. Nunca borra.
const recibirExcel = (req, res, next) => upload.single('file')(req, res, (err) => {
  if (!err) return next();
  const error = err.code === 'LIMIT_FILE_SIZE' ? `El archivo supera ${MAX_MB} MB` : 'No se pudo recibir el archivo';
  res.status(400).json({ error });
});

router.post('/inventario-equipos/excel', recibirExcel, asyncHandler(async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No se recibió ningún archivo' });
  let filas;
  try {
    filas = leerFilas(req.file.buffer);
  } catch (e) {
    if (e instanceof ExcelInvalido) return res.status(400).json({ error: e.message });
    throw e;
  }
  const resultado = analizar(filas, await InventarioEquipo.findAll({ raw: true }));
  if (req.body.aplicar !== '1') return res.json(resultado);
  if (resultado.errores.length) return res.status(400).json({ error: 'Corrige los errores del archivo antes de guardarlo' });

  const cambios = req.body.actualizar === '1' ? resultado.cambios : [];
  await sequelize.transaction(async (transaction) => {
    const nuevos = resultado.nuevos.map((datos) => {
      const rec = { ...datos, cantidad: datos.cantidad ?? 1, estado: datos.estado || 'En Bodega' };
      if (rec.costoUniCOP == null) rec.costoUniCOP = costoCOPDesdeUSD(rec);
      return { ...rec, ...calcularDerivados(rec) };
    });
    await InventarioEquipo.bulkCreate(nuevos, { transaction });
    for (const { idInventario, campos } of cambios) {
      const item = await InventarioEquipo.findByPk(idInventario, { transaction });
      const data = Object.fromEntries(campos.map(c => [c.campo, c.despues]));
      await item.update({ ...data, ...calcularDerivados({ ...item.toJSON(), ...data }) }, { transaction });
    }
  });
  res.json({ message: `${resultado.nuevos.length} equipo(s) agregado(s) · ${cambios.length} actualizado(s)` });
}));

// ─── CRUD manual ────────────────────────────────────────────────────────────

const INV_STR_FIELDS  = ['descripcion', 'proveedor', 'serie', 'estado'];
const INV_NUM_FIELDS  = ['costoUnitarioUSD', 'envioUSD', 'impuestosUSD', 'transporteCOP', 'cantidad', 'totalUSD', 'trm', 'costoUniCOP', 'precioSugerido'];
const INV_DATE_FIELDS = ['fechaCompra'];

function sanitizeInventarioBody(body) {
  const out = {};
  for (const f of INV_STR_FIELDS)  if (body[f] !== undefined) out[f] = str(body[f]);
  for (const f of INV_NUM_FIELDS)  if (body[f] !== undefined) out[f] = num(body[f]);
  for (const f of INV_DATE_FIELDS) if (body[f] !== undefined) out[f] = str(body[f]);
  return out;
}

// Los campos financieros derivados se calculan siempre en el servidor a partir
// de costo unitario, cantidad y precio sugerido — la misma aritmética del Excel
// (utilidad = margen sobre costo). Así un PUT parcial nunca los deja inconsistentes.
function calcularDerivados(rec) {
  const costoUni = Number(rec.costoUniCOP) || 0;
  const cantidad = Number(rec.cantidad) || 1;
  const precio   = Number(rec.precioSugerido) || 0;
  const derivados = { costoTotalCOP: costoUni * cantidad };
  if (costoUni > 0 && precio > 0) {
    derivados.utilidadPct = Number((((precio - costoUni) / costoUni) * 100).toFixed(2));
    derivados.ganancia    = (precio - costoUni) * cantidad;
  } else {
    derivados.utilidadPct = null;
    derivados.ganancia    = null;
  }
  return derivados;
}

// Catálogo de referencias para el formulario: las que ya existen en el
// inventario y en el histórico de ventas de equipos, más las más conocidas
// del mercado de TV boxes/sticks en Colombia.
const REFERENCIAS_CONOCIDAS = [
  'Fire TV HD', 'Fire TV LITE', 'Fire TV 4K', 'Fire TV 4K MAX', 'Fire TV Cube',
  'Watch ONN 4K Original', 'Watch ONN 4K China', 'Watch ONN HD Original',
  'Xiaomi TV Stick 4K', 'Xiaomi TV Box S',
  'Chromecast con Google TV', 'Roku Express 4K', 'Roku Streaming Stick', 'Apple TV 4K',
];

// Variantes retiradas del selector por ser similares al catálogo Watch ONN
// (siguen existiendo en registros históricos, pero no se ofrecen para equipos nuevos)
const REFERENCIAS_EXCLUIDAS = new Set(['watch-onn-china', 'onn tv box 4k', 'onn streaming stick']);

// ─── Cruce con Ventas de Equipos ─────────────────────────────────────────────
// Canoniza nombres de dispositivo para cruzar `tipoFire` (ventas) con
// `descripcion` (inventario): minúsculas, sin acentos ni separadores, más un
// mapa de alias para nombres históricos que refieren al mismo equipo físico
// ("Fire TV 4KMAX" ≡ "Fire TV 4K MAX" ≡ "FireTV Stick 4K Max").
const DEVICE_ALIAS = {
  watchonn4kchina:  'watchonnchina',
  firetvstickhd:    'firetvhd',
  firetvsticklite:  'firetvlite',
  firetvstick4k:    'firetv4k',
  firetvstick4kmax: 'firetv4kmax',
};

function canonDevice(nombre) {
  const base = (nombre ?? '')
    .toString()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
  return DEVICE_ALIAS[base] || base;
}

// GET /inventario-equipos/disponibles?tipo=<nombre de dispositivo>
// Unidades del inventario que se pueden vender: con serie, sin venta asociada
// (serie ↔ VentaEquipo.serial) y no marcadas como vendidas. Si viene `tipo`,
// filtra por nombre de dispositivo canonizado.
router.get('/inventario-equipos/disponibles', asyncHandler(async (req, res) => {
  const items = await InventarioEquipo.findAll({
    where: { serie: { [Op.ne]: null } },
    include: [{ model: VentaEquipo, as: 'venta', attributes: ['idVM'], required: false }],
    order: [['idInventario', 'ASC']],
  });

  const tipoCanon = canonDevice(req.query.tipo);
  const disponibles = items
    .filter(i => !i.venta && (i.estado || '').toLowerCase() !== 'vendido')
    .filter(i => !tipoCanon || canonDevice(i.descripcion) === tipoCanon)
    .map(i => ({
      idInventario: i.idInventario,
      serie: i.serie,
      descripcion: i.descripcion,
      precioSugerido: i.precioSugerido,
      costoUniCOP: i.costoUniCOP,
    }));

  res.json({ disponibles });
}));

router.get('/inventario-equipos/referencias', asyncHandler(async (_req, res) => {
  const [inv, ventas] = await Promise.all([
    InventarioEquipo.findAll({ attributes: ['descripcion'], raw: true }),
    VentaEquipo.findAll({ attributes: ['tipoFire'], raw: true }),
  ]);
  const vistas = new Set();
  const referencias = [];
  for (const nombre of [
    ...inv.map(r => r.descripcion),
    ...ventas.map(r => r.tipoFire),
    ...REFERENCIAS_CONOCIDAS,
  ]) {
    const limpio = (nombre || '').trim();
    if (!limpio) continue;
    const clave = limpio.toLowerCase();
    if (vistas.has(clave) || REFERENCIAS_EXCLUIDAS.has(clave)) continue;
    vistas.add(clave);
    referencias.push(limpio);
  }
  res.json({ referencias: referencias.sort((a, b) => a.localeCompare(b, 'es')) });
}));

// TRM del día: fuente oficial (Superfinanciera vía datos.gov.co); si no hay
// internet cae al último TRM registrado en Costo Pantalla.
router.get('/inventario-equipos/trm', asyncHandler(async (_req, res) => {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5000);
    const r = await fetch('https://www.datos.gov.co/resource/32sa-8pi3.json?$limit=1&$order=vigenciadesde%20DESC', { signal: ctrl.signal });
    clearTimeout(timer);
    if (r.ok) {
      const [row] = await r.json();
      const valor = Number(row?.valor);
      if (valor > 0) {
        return res.json({ trm: valor, fuente: 'datos.gov.co (oficial)', vigencia: String(row.vigenciadesde || '').slice(0, 10) });
      }
    }
  } catch { /* sin conexión: usar el respaldo local */ }
  const ult = await CostoPantalla.findOne({
    where: { trm: { [Op.gt]: 0 } },
    order: [['anio', 'DESC'], ['id', 'DESC']],
    raw: true,
  });
  if (ult) return res.json({ trm: Number(ult.trm), fuente: 'último registro de Costo Pantalla', vigencia: `${ult.mes} ${ult.anio}` });
  res.json({ trm: null, fuente: null, vigencia: null });
}));

// Fórmula de importación del negocio:
// costoUniCOP = (USD unitario + envío USD + impuestos USD) × TRM + transporte COP
function costoCOPDesdeUSD(rec) {
  const usd = (Number(rec.costoUnitarioUSD) || 0) + (Number(rec.envioUSD) || 0) + (Number(rec.impuestosUSD) || 0);
  const trm = Number(rec.trm) || 0;
  if (usd > 0 && trm > 0) return Math.round(usd * trm + (Number(rec.transporteCOP) || 0));
  return null;
}

// Siguiente consecutivo "inNNN" para prellenar el formulario de nuevo equipo
router.get('/inventario-equipos/next-id', asyncHandler(async (_req, res) => {
  const rows = await InventarioEquipo.findAll({ attributes: ['idInventario'], raw: true });
  const max = rows.reduce((m, r) => {
    const n = parseInt(String(r.idInventario).replace(/^in/i, ''), 10);
    return Number.isFinite(n) && n > m ? n : m;
  }, 0);
  res.json({ nextId: `in${String(max + 1).padStart(3, '0')}` });
}));

router.post('/inventario-equipos', asyncHandler(async (req, res) => {
  const data = sanitizeInventarioBody(req.body);
  const idInventario = str(req.body.idInventario);
  if (!idInventario) return res.status(400).json({ error: 'El ID de inventario es obligatorio' });
  if (!data.descripcion) return res.status(400).json({ error: 'La descripción es obligatoria' });
  const existe = await InventarioEquipo.findByPk(idInventario);
  if (existe) return res.status(409).json({ error: `Ya existe un equipo con el ID "${idInventario}"` });
  if (data.cantidad == null) data.cantidad = 1;
  const errorCantidad = errorCantidadInventario(data.cantidad);
  if (errorCantidad) return res.status(400).json({ error: errorCantidad });
  if (!data.estado) data.estado = 'En Bodega';
  if (data.costoUniCOP == null) {
    const auto = costoCOPDesdeUSD(data);
    if (auto != null) data.costoUniCOP = auto;
  }
  const item = await InventarioEquipo.create({ idInventario, ...data, ...calcularDerivados(data) });
  res.status(201).json(item);
}));

// POST /inventario-equipos/bulk — registra varias unidades físicas de la MISMA
// referencia en una sola operación: una fila por serie, cantidad=1 cada una
// (igual al patrón ya existente en el Excel importado: p. ej. in001-in004 son
// 4 "Watch-onn-china" individuales). Los IDs se asignan consecutivamente en
// esta misma operación para no colisionar con /next-id si se guardan lotes seguidos.
router.post('/inventario-equipos/bulk', asyncHandler(async (req, res) => {
  const data = sanitizeInventarioBody(req.body);
  if (!data.descripcion) return res.status(400).json({ error: 'La descripción es obligatoria' });

  const seriesRaw = Array.isArray(req.body.series) ? req.body.series : [];
  if (seriesRaw.length === 0) return res.status(400).json({ error: 'Debes ingresar la serie de al menos un equipo' });
  if (seriesRaw.length > MAX_LOTE) return res.status(400).json({ error: `Máximo ${MAX_LOTE} equipos por lote` });

  const series = seriesRaw.map(s => str(s));
  if (series.some(s => !s)) return res.status(400).json({ error: 'Todas las series deben estar completas — no puede quedar ninguna en blanco' });

  const vistas = new Set();
  for (const s of series) {
    const clave = s.toLowerCase();
    if (vistas.has(clave)) return res.status(400).json({ error: `La serie "${s}" está repetida en el formulario` });
    vistas.add(clave);
  }

  const duplicadas = await InventarioEquipo.findAll({ where: { serie: { [Op.in]: series } }, attributes: ['serie'], raw: true });
  if (duplicadas.length > 0) {
    return res.status(409).json({ error: `Ya existe(n) en el inventario la(s) serie(s): ${duplicadas.map(d => d.serie).join(', ')}` });
  }

  delete data.serie;    // se asigna una distinta por fila más abajo
  delete data.cantidad; // cada fila representa una única unidad física
  if (data.costoUniCOP == null) {
    const auto = costoCOPDesdeUSD(data);
    if (auto != null) data.costoUniCOP = auto;
  }
  if (!data.estado) data.estado = 'En Bodega';

  const rows = await InventarioEquipo.findAll({ attributes: ['idInventario'], raw: true });
  let max = rows.reduce((m, r) => {
    const n = parseInt(String(r.idInventario).replace(/^in/i, ''), 10);
    return Number.isFinite(n) && n > m ? n : m;
  }, 0);

  const registros = series.map((serie) => {
    max += 1;
    const rec = { ...data, cantidad: 1, serie };
    return { idInventario: `in${String(max).padStart(3, '0')}`, ...rec, ...calcularDerivados(rec) };
  });

  const creados = await InventarioEquipo.bulkCreate(registros);
  res.status(201).json({ message: `${creados.length} equipo(s) de "${data.descripcion}" agregados al inventario`, items: creados });
}));

router.put('/inventario-equipos/:idInventario', asyncHandler(async (req, res) => {
  const item = await InventarioEquipo.findByPk(req.params.idInventario);
  if (!item) return res.status(404).json({ error: 'Equipo no encontrado' });
  const data = sanitizeInventarioBody(req.body);
  // Solo si cambia: un registro antiguo fuera de rango se puede seguir editando
  if (data.cantidad !== undefined && data.cantidad !== item.cantidad) {
    const errorCantidad = errorCantidadInventario(data.cantidad);
    if (errorCantidad) return res.status(400).json({ error: errorCantidad });
  }
  const merged = { ...item.toJSON(), ...data };
  await item.update({ ...data, ...calcularDerivados(merged) });
  const updated = await InventarioEquipo.findByPk(req.params.idInventario, {
    include: [{ model: VentaEquipo, as: 'venta', attributes: ['idVM', 'customerId', 'nombre', 'apellido', 'nickname', 'fecha', 'precioVenta'] }],
  });
  res.json(updated);
}));

router.delete('/inventario-equipos/:idInventario', asyncHandler(async (req, res) => {
  const item = await InventarioEquipo.findByPk(req.params.idInventario);
  if (!item) return res.status(404).json({ error: 'Equipo no encontrado' });
  await item.destroy();
  res.json({ message: `Equipo ${req.params.idInventario} eliminado del inventario` });
}));

module.exports = router;
