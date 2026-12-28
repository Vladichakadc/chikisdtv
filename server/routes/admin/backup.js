const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const { rateLimit } = require('express-rate-limit');
const sequelize = require('../../config/database');
const asyncHandler = require('../../middleware/asyncHandler');
const { estadoCopias, rutaDeCopia } = require('../../services/copiasDiarias');

const dbPath = process.env.DATABASE_PATH || path.join(__dirname, '../../../database.sqlite');
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 100 * 1024 * 1024 } });

// Cada descarga lee la base completa: tope para que un error o un abuso no sature el disco
const limite = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiadas solicitudes de copias. Espera un minuto.' },
});

// Descarga una copia del archivo SQLite actual (local o de producción, según
// donde corra el servidor). El checkpoint consolida el WAL en el archivo
// principal para que la copia descargada quede completa y consistente.
router.get('/backup/database', limite, asyncHandler(async (req, res) => {
  await sequelize.query('PRAGMA wal_checkpoint(TRUNCATE)');

  if (!fs.existsSync(dbPath)) {
    return res.status(404).json({ error: 'No se encontró el archivo de base de datos' });
  }

  const fecha = new Date().toISOString().slice(0, 10);
  res.download(dbPath, `chikisdtv-backup-${fecha}.sqlite`);
}));

// Copias automáticas diarias (services/copiasDiarias.js): estado y descarga
router.get('/backup/copias', limite, (_req, res) => res.json(estadoCopias()));
router.get('/backup/copias/:nombre', limite, (req, res) => {
  const ruta = rutaDeCopia(req.params.nombre);
  if (!ruta) return res.status(404).json({ error: 'Esa copia no existe' });
  res.download(ruta, req.params.nombre);
});

// Restaura la base de datos local a partir de un archivo .sqlite subido
// (ej. un respaldo descargado de producción). Solo disponible fuera de
// producción: reemplaza database.sqlite y reabre la conexión Sequelize
// contra el archivo nuevo, sin reiniciar el proceso.
router.post('/backup/restore', upload.single('file'), asyncHandler(async (req, res) => {
  if (process.env.NODE_ENV === 'production') {
    return res.status(403).json({ error: 'Esta operación no está disponible en producción' });
  }

  if (!req.file) {
    return res.status(400).json({ error: 'No se recibió ningún archivo' });
  }

  if (req.file.buffer.slice(0, 16).toString('utf8') !== 'SQLite format 3\0') {
    return res.status(400).json({ error: 'El archivo no es una base de datos SQLite válida' });
  }

  // Sequelize cachea una única conexión sqlite en connectionManager.connections.default.
  // Hay que cerrarla y eliminarla del caché para soltar el archivo; la próxima
  // consulta abrirá una conexión nueva contra el archivo restaurado.
  const connections = sequelize.connectionManager.connections;
  if (connections.default) {
    await new Promise((resolve, reject) => connections.default.close((err) => (err ? reject(err) : resolve())));
    delete connections.default;
  }

  if (fs.existsSync(dbPath)) {
    const fecha = new Date().toISOString().replace(/[:.]/g, '-');
    fs.copyFileSync(dbPath, `${dbPath}.bak_${fecha}`);
  }

  fs.writeFileSync(dbPath, req.file.buffer);
  for (const suffix of ['-wal', '-shm']) {
    const sidecar = `${dbPath}${suffix}`;
    if (fs.existsSync(sidecar)) fs.unlinkSync(sidecar);
  }

  // Reabre la conexión y restaura el pragma synchronous (no persiste en el archivo).
  await sequelize.query('PRAGMA synchronous = NORMAL');

  res.json({ success: true, message: 'Base de datos restaurada correctamente.' });
}));

module.exports = router;
