const express = require('express');
const router = express.Router();
const path = require('path');
const XLSX = require('xlsx');
const { Op } = require('sequelize');
const multer = require('multer');
const sequelize = require('../../config/database');
const { CuentaPadre } = require('../../models');
const { registrarAccesoCredencial } = require('../../services/bitacoraCredenciales');
const { datosAvisoCredenciales } = require('../../services/avisoCredenciales');
const asyncHandler = require('../../middleware/asyncHandler');
const { leerExcelOrigen, autoImportarSiDisponible } = require('../../utils/excelOrigen');
const { crearExcel, enviarExcel, fechaISO, fechaCorta } = require('../../utils/excelCorporativo');
const { calcDias } = require('../../utils/planificadorAlerta');
const { todayStr } = require('../../utils/dateUtils');
const { pantallasEnUso } = require('../../services/fallasCuenta');
const { ensurePantallasCuentasPadre } = require('../../services/planificadorImportService');

// Toda cuenta padre nueva debe tener sus pantallas libres en el Planificador.
// Antes se revisaba en cada carga del Planificador (escribiendo en un GET);
// ahora se hace justo después de cada cambio en Cuentas Padre.
async function asegurarPantallas() {
  try { await ensurePantallasCuentasPadre(); }
  catch (e) { console.warn('[CUENTAS PADRE] No se pudieron crear pantallas libres:', e.message); }
}

// La contraseña no viaja en las cargas: se pide aparte y queda registrada
function sinClave(cuenta) {
  const { contrasena, ...resto } = cuenta.toJSON();
  return { ...resto, tienePassword: !!contrasena };
}
const listar = async () => (await CuentaPadre.findAll({ order: [['cuentaId', 'ASC']] })).map(sinClave);

// Un campo vacío significa "sin cambios": nunca borra la contraseña guardada
function datosCuenta(body = {}) {
  const { contrasena, ...resto } = body;
  return String(contrasena ?? '').trim() ? { ...resto, contrasena: String(contrasena).trim() } : resto;
}

// Copia de la tabla antes de la última carga de Excel o restauración, para poder deshacerla
// (con las contraseñas cifradas, sin pasar por el navegador). Vive en memoria:
// si el servidor se reinicia, esa carga ya no se puede deshacer desde la app.
let copiaAntesDeCargar = null;

const upload = multer({ storage: multer.memoryStorage() });

// ─── Exportación a Excel ───────────────────────────────────────────────────

const DIAS_ALERTA_CP = 30;

const estadoDias = (dias) => (dias == null ? null : dias <= 0 ? 'mal' : dias <= DIAS_ALERTA_CP ? 'alerta' : 'bien');
const estadoCuenta = (estado) => {
  const v = (estado || '').trim();
  if (!v) return null;
  return v === 'Válido' ? 'bien' : ['Vencido', 'Inactivo'].includes(v) ? 'mal' : 'neutro';
};

// Los títulos de las columnas los reconoce también /cuentas-padre/upload: este
// archivo se puede editar en Excel y volver a cargar.
const COLUMNAS_CP = [
  { titulo: 'ID Cuenta', ancho: 12, valor: r => r.cuentaId },
  { titulo: 'Usuario', ancho: 24, valor: r => r.nombreUsuario },
  { titulo: 'Contraseña', ancho: 20, valor: r => r.contrasena },
  { titulo: 'Crédito', ancho: 11, tipo: 'entero', total: 'suma', valor: r => r.credito },
  { titulo: 'Inicio', ancho: 13, tipo: 'fecha', valor: r => r.fechaInicio },
  { titulo: 'Fin', ancho: 13, tipo: 'fecha', valor: r => r.fechaFin },
  { titulo: 'Días', ancho: 10, tipo: 'dias', valor: r => r.dias, estado: r => estadoDias(r.dias) },
  { titulo: 'SmartTV', ancho: 13, tipo: 'centro', valor: r => r.smartTv },
  { titulo: 'Estado', ancho: 13, tipo: 'centro', valor: r => r.estado, estado: r => estadoCuenta(r.estado) },
];

// ============ CUENTAS PADRE CRUD ============

// Con reemplazar, el archivo pasa a ser la tabla completa. Se lee antes de
// borrar nada: sin archivo, o sin cuentas en él, la tabla queda como estaba.
async function importCuentasPadre(reemplazar = false) {
  const filePath = path.join(__dirname, '../../../Tablas/Tabla_Cuentaspadre.xlsx');
  const wb = leerExcelOrigen(filePath);
  const ws = wb.Sheets[wb.SheetNames[0]];
  const raw = XLSX.utils.sheet_to_json(ws, { header: 1 });
  const records = raw.slice(1)
    .filter(row => row[0])
    .map(row => ({
      cuentaId:      String(row[0]).trim(),
      nombreUsuario: row[1] ? String(row[1]).trim() : null,
      contrasena:    row[2] != null ? String(row[2]).trim() : null,
      credito:       row[3] != null ? Number(row[3]) : null,
      fechaInicio:   row[4] ? String(row[4]).split(' ')[0] : null,
      fechaFin:      row[5] ? String(row[5]).split(' ')[0] : null,
      smartTv:       row[6] ? String(row[6]).trim() : null,
      estado:        row[7] ? String(row[7]).trim() : null,
    }));
  if (reemplazar && !records.length) throw new Error('El archivo Tabla_Cuentaspadre.xlsx no trae cuentas. No se cambió nada.');
  await sequelize.transaction(async (transaction) => {
    if (reemplazar) await CuentaPadre.destroy({ where: {}, transaction });
    if (records.length > 0) {
      await CuentaPadre.bulkCreate(records, {
        updateOnDuplicate: ['nombreUsuario', 'contrasena', 'credito', 'fechaInicio', 'fechaFin', 'smartTv', 'estado'],
        transaction,
      });
    }
  });
  return records.length;
}

router.get('/cuentas-padre', asyncHandler(async (_req, res) => {
  const count = await CuentaPadre.count();
  if (count === 0) await autoImportarSiDisponible(importCuentasPadre);
  res.json(await listar());
}));

// POST /cuentas-padre/credenciales — contraseñas de las cuentas pedidas
const MOTIVOS_CLAVE = new Set(['cuentas_padre', 'edicion_cuenta', 'edicion']);
router.post('/cuentas-padre/credenciales', asyncHandler(async (req, res) => {
  const ids = Array.isArray(req.body?.cuentaIds) ? [...new Set(req.body.cuentaIds.map(v => String(v || '').trim()).filter(Boolean))] : [];
  if (!ids.length || ids.length > 1000) return res.status(400).json({ error: 'Indica entre 1 y 1000 cuentas.' });
  if (!MOTIVOS_CLAVE.has(req.body.motivo)) return res.status(400).json({ error: 'Motivo de acceso no válido.' });
  const cuentas = await CuentaPadre.findAll({ where: { cuentaId: { [Op.in]: ids } } });
  await registrarAccesoCredencial(req, req.body.motivo, cuentas.map(c => c.cuentaId));
  res.json({ credenciales: Object.fromEntries(cuentas.map(c => [c.cuentaId, c.contrasena || ''])) });
}));

// GET /cuentas-padre/export — todas las cuentas en Excel
router.get('/cuentas-padre/export', asyncHandler(async (req, res) => {
  const rows = await CuentaPadre.findAll({ order: [['cuentaId', 'ASC']] });
  // El Excel incluye contraseñas: queda constancia en la bitácora
  await registrarAccesoCredencial(req, 'exportar_cuentas_padre', rows.map(r => r.cuentaId));
  const filas = rows.map(r => { const d = r.toJSON(); return { ...d, dias: calcDias(fechaISO(d.fechaFin)) }; });
  const hoy = todayStr();
  const vencidas = filas.filter(f => f.dias != null && f.dias <= 0).length;
  const libro = crearExcel({
    hoja: 'Cuentas Padre', titulo: 'Cuentas Padre', columnas: COLUMNAS_CP, filas,
    subtitulo: `Generado ${fechaCorta(hoy)} · ${filas.length} cuentas · ${vencidas} vencidas`,
  });
  await enviarExcel(res, libro, `CuentasPadre_${hoy}`);
}));

const DIFF_FIELDS = ['nombreUsuario', 'contrasena', 'credito', 'fechaInicio', 'fechaFin', 'smartTv', 'estado'];
const NUM_DIFF_FIELDS = new Set(['credito']);

function fieldChanged(nv, ov, isNum) {
  const a = nv ?? null;
  const b = ov ?? null;
  if (a === null && b === null) return false;
  if (a === null || b === null) return true;
  return isNum ? Number(a) !== Number(b) : String(a).trim() !== String(b).trim();
}

router.post('/cuentas-padre/upload', upload.single('file'), asyncHandler(async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No se recibió ningún archivo' });

  const wb = XLSX.read(req.file.buffer, { type: 'buffer' });
  const ws = wb.Sheets[wb.SheetNames[0]];
  const raw = XLSX.utils.sheet_to_json(ws, { header: 1 });

  // Detectar la fila de encabezados exigiendo "usuario" Y "contraseña" en la
  // misma fila — el archivo puede traer filas de título sueltas antes
  // (ej. "Datos del usuario final") que no son la fila de columnas real
  const headerIdx = raw.findIndex(r =>
    Array.isArray(r) &&
    r.some(c => /usuario/i.test(String(c || ''))) &&
    r.some(c => /contrase/i.test(String(c || '')))
  );
  if (headerIdx === -1) {
    return res.status(400).json({ error: 'No se encontró una fila de encabezados con las columnas "Nombre de usuario" y "Contraseña"' });
  }
  const header = raw[headerIdx].map(h => String(h || '').toLowerCase().trim());
  const colIdx = (regex) => header.findIndex(h => regex.test(h));
  const idx = {
    cuentaId:      colIdx(/^id\b/),
    nombreUsuario: colIdx(/usuario/),
    contrasena:    colIdx(/contrase/),
    credito:       colIdx(/cr[eé]dito/),
    fechaInicio:   colIdx(/inicio/),
    fechaFin:      colIdx(/fin/),
    smartTv:       colIdx(/smart/),
    estado:        colIdx(/estado/),
  };

  const val = (row, key) => {
    const i = idx[key];
    return i > -1 && row[i] != null && row[i] !== '' ? row[i] : null;
  };

  // Cargar todos los registros existentes con todos sus campos para comparación
  const existing = await CuentaPadre.findAll();
  const existingMap = {};
  existing.forEach(r => { existingMap[r.cuentaId] = r.toJSON(); });

  // Mapa nombreUsuario → cuentaId (para resolver filas sin ID)
  const byUsername = {};
  existing.forEach(r => {
    if (r.nombreUsuario) byUsername[r.nombreUsuario.trim().toLowerCase()] = r.cuentaId;
  });

  // Siguiente M-número disponible
  const mNums = existing
    .map(r => r.cuentaId)
    .filter(id => /^M\d+$/i.test(id))
    .map(id => parseInt(id.slice(1), 10));
  let nextNum = mNums.length > 0 ? Math.max(...mNums) + 1 : 100;

  // Un ID que ya existe pero con un usuario desconocido puede ser un cambio de
  // usuario o una cuenta nueva: no se adivina, se pregunta antes de guardar.
  // Si el usuario anterior también viene en el archivo, esa cuenta sigue igual.
  let decisiones;
  try { decisiones = new Map(Object.entries(JSON.parse(req.body?.decisiones || '{}'))); } catch { return res.status(400).json({ error: 'La confirmación de la carga no es válida.' }); }
  const filas = raw.slice(headerIdx + 1);
  const clave = (v) => String(v ?? '').trim().toLowerCase();
  const enArchivo = new Set(filas.map(r => clave(val(r, 'nombreUsuario'))));
  const porId = new Map(existing.map(r => [clave(r.cuentaId), r]));
  const dudas = new Map();
  for (const row of filas) {
    const usuario = clave(val(row, 'nombreUsuario'));
    const actual = porId.get(clave(val(row, 'cuentaId')));
    if (!usuario || byUsername[usuario] || dudas.has(usuario) || !actual || enArchivo.has(clave(actual.nombreUsuario))) continue;
    dudas.set(usuario, { clave: usuario, cuentaId: actual.cuentaId, usuarioActual: actual.nombreUsuario, usuarioNuevo: String(val(row, 'nombreUsuario')).trim() });
  }
  const sinResponder = [...dudas.values()].filter(d => !['cambio', 'nueva'].includes(decisiones.get(d.clave)));
  if (sinResponder.length) {
    const enUso = await pantallasEnUso({ cuentaId: sinResponder.map(d => d.cuentaId) });
    const pantallas = (id) => enUso.filter(p => p.cuentaId === id).reduce((s, p) => s + (Number(p.pantallas) || 1), 0);
    return res.status(409).json({
      error: 'Hay cuentas con un usuario distinto al guardado. No se guardó nada.',
      porConfirmar: sinResponder.map(d => ({ ...d, pantallas: pantallas(d.cuentaId) })),
    });
  }
  const renombradas = [...dudas.values()].filter(d => decisiones.get(d.clave) === 'cambio');
  if (new Set(renombradas.map(d => d.cuentaId)).size < renombradas.length) {
    return res.status(400).json({ error: 'Una misma cuenta no puede cambiar a dos usuarios distintos. No se guardó nada.' });
  }
  for (const d of renombradas) byUsername[d.clave] = d.cuentaId;

  // cuentaId → datos escritos en el archivo (sin las celdas vacías)
  const delArchivo = new Map();
  let newCount = 0;
  let matchedCount = 0;

  for (const row of filas) {
    const nombreUsuarioRaw = val(row, 'nombreUsuario');
    if (!nombreUsuarioRaw) continue;

    const nombreUsuario = String(nombreUsuarioRaw).trim();

    // La cuenta se reconoce por su usuario (o por el cambio que se confirmó)
    const found = byUsername[nombreUsuario.toLowerCase()];
    let cuentaId;
    if (found) {
      cuentaId = found;        // mantener el ID existente en DB
      matchedCount++;
    } else {
      cuentaId = `M${nextNum}`; // cuenta nueva: ID automático
      byUsername[nombreUsuario.toLowerCase()] = cuentaId; // si se repite en el archivo, es la misma
      nextNum++;
      newCount++;
    }

    // Una celda vacía o una columna que falta no dice nada: se conserva lo guardado
    const texto = (k) => String(val(row, k) ?? '').trim() || undefined;
    const fecha = (k) => { const v = texto(k); return v && (fechaISO(val(row, k)) || v.split(' ')[0]); };
    const credito = texto('credito') ? Number(val(row, 'credito')) : NaN;
    const datos = {
      nombreUsuario, contrasena: texto('contrasena'), credito: Number.isFinite(credito) ? credito : undefined,
      fechaInicio: fecha('fechaInicio'), fechaFin: fecha('fechaFin'), smartTv: texto('smartTv'), estado: texto('estado'),
    };
    for (const k of Object.keys(datos)) if (datos[k] === undefined) delete datos[k];
    delArchivo.set(cuentaId, { ...delArchivo.get(cuentaId), ...datos });
  }
  const records = [...delArchivo].map(([cuentaId, datos]) => ({ cuentaId, ...datos }));

  // Calcular diff antes del upsert (estado "antes" vs "después" por registro)
  const diff = records.map(rec => {
    const old = existingMap[rec.cuentaId];
    if (!old) return { cuentaId: rec.cuentaId, nombreUsuario: rec.nombreUsuario, status: 'nueva', cambios: [] };
    const cambios = [];
    for (const campo of DIFF_FIELDS) {
      if (rec[campo] !== undefined && fieldChanged(rec[campo], old[campo], NUM_DIFF_FIELDS.has(campo))) {
        const ver = campo === 'contrasena' ? (v => (v ? '••••••' : null)) : (v => v ?? null);
        cambios.push({ campo, antes: ver(old[campo]), despues: ver(rec[campo]) });
      }
    }
    return {
      cuentaId: rec.cuentaId,
      nombreUsuario: rec.nombreUsuario,
      status: cambios.length > 0 ? 'actualizada' : 'sin_cambio',
      cambios,
    };
  });

  const updatedCount   = diff.filter(d => d.status === 'actualizada').length;
  const unchangedCount = diff.filter(d => d.status === 'sin_cambio').length;

  const copia = await CuentaPadre.findAll({ raw: true });
  // Se escriben solo los campos que cambiaron, todos o ninguno
  await sequelize.transaction(async (transaction) => {
    for (const [i, d] of diff.entries()) {
      const rec = records[i];
      if (d.status === 'nueva') await CuentaPadre.create(rec, { transaction });
      else if (d.cambios.length) {
        const cambios = Object.fromEntries(d.cambios.map(c => [c.campo, rec[c.campo]]));
        await CuentaPadre.update(cambios, { where: { cuentaId: rec.cuentaId }, transaction });
      }
    }
  });
  copiaAntesDeCargar = copia;

  const all = await listar();

  const parts = [`${records.length} cuenta(s) procesada(s)`];
  if (newCount > 0)       parts.push(`${newCount} nueva(s)`);
  if (updatedCount > 0)   parts.push(`${updatedCount} actualizada(s)`);
  if (unchangedCount > 0) parts.push(`${unchangedCount} sin cambio`);

  await asegurarPantallas();
  res.json({ message: parts.join(' · '), newCount, matchedCount, updatedCount, unchangedCount, diff, rows: all });
}));

router.post('/cuentas-padre/restore', asyncHandler(async (_req, res) => {
  const snapshot = copiaAntesDeCargar;
  if (!snapshot) return res.status(409).json({ error: 'Esta carga ya no se puede deshacer: el servidor se reinició o ya se deshizo.' });

  const snapshotIds = snapshot.map(r => r.cuentaId);

  // Eliminar filas creadas por la carga que no estaban en el snapshot
  if (snapshotIds.length > 0) {
    await CuentaPadre.destroy({ where: { cuentaId: { [Op.notIn]: snapshotIds } } });
  } else {
    await CuentaPadre.destroy({ where: {} });
  }

  // Restaurar todos los registros del snapshot
  const CUENTA_PADRE_FIELDS = ['cuentaId', 'nombreUsuario', 'contrasena', 'credito', 'fechaInicio', 'fechaFin', 'smartTv', 'estado'];
  if (snapshot.length > 0) {
    const records = snapshot.map(r => {
      const record = {};
      for (const f of CUENTA_PADRE_FIELDS) record[f] = r[f] ?? null;
      return record;
    });
    await CuentaPadre.bulkCreate(records, {
      updateOnDuplicate: CUENTA_PADRE_FIELDS.filter(f => f !== 'cuentaId'),
    });
  }

  copiaAntesDeCargar = null;
  const all = await listar();
  await asegurarPantallas();
  res.json({ message: 'Tabla restaurada al estado anterior', rows: all });
}));

router.post('/cuentas-padre/import', asyncHandler(async (_req, res) => {
  const copia = await CuentaPadre.findAll({ raw: true });
  const count = await importCuentasPadre(true);
  copiaAntesDeCargar = copia;
  const all = await listar();
  await asegurarPantallas();
  res.json({ message: `${count} cuentas restauradas desde Tabla_Cuentaspadre.xlsx`, rows: all });
}));

// GET /cuentas-padre/:cuentaId/aviso-credenciales — datos para avisar a los
// clientes de una cuenta padre que sus credenciales cambiaron por mantenimiento:
// usuario y contraseña vigentes + clientes de la cuenta (agrupados, con sus
// nicknames y teléfono para WhatsApp). El acceso queda en la bitácora.
router.get('/cuentas-padre/:cuentaId/aviso-credenciales', asyncHandler(async (req, res) => {
  const datos = await datosAvisoCredenciales(req.params.cuentaId);
  if (!datos) return res.status(404).json({ error: 'Cuenta padre no encontrada' });
  const { idPantallas, ...respuesta } = datos;
  await registrarAccesoCredencial(req, 'aviso_mantenimiento', idPantallas);
  res.json(respuesta);
}));

router.post('/cuentas-padre', asyncHandler(async (req, res) => {
  const cuenta = await CuentaPadre.create(datosCuenta(req.body));
  await asegurarPantallas();
  res.status(201).json(sinClave(cuenta));
}));

router.put('/cuentas-padre/:cuentaId', asyncHandler(async (req, res) => {
  const cuenta = await CuentaPadre.findByPk(req.params.cuentaId);
  if (!cuenta) return res.status(404).json({ error: 'Cuenta no encontrada' });
  await cuenta.update(datosCuenta(req.body));
  await asegurarPantallas();
  res.json(sinClave(cuenta));
}));

router.delete('/cuentas-padre/:cuentaId', asyncHandler(async (req, res) => {
  const cuenta = await CuentaPadre.findByPk(req.params.cuentaId);
  if (!cuenta) return res.status(404).json({ error: 'Cuenta no encontrada' });
  await cuenta.destroy();
  res.json({ ok: true });
}));

module.exports = router;
