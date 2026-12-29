const express = require('express');
const { servicioClientes } = require('../../services/servicioClientes');
const { fichaCliente } = require('../../services/fichaCliente');
const { enCache } = require('../../utils/cacheDashboard');
const router = express.Router();
const bcrypt = require('bcryptjs');
const path = require('path');
const XLSX = require('xlsx');
const { Client, TablaCliente } = require('../../models');
const asyncHandler = require('../../middleware/asyncHandler');
const { renombrarCliente, impactoRenombrar, ErrorRenombrar } = require('../../services/renombrarCliente');
const { leerExcelOrigen, autoImportarSiDisponible } = require('../../utils/excelOrigen');
const { telefonosCuenta, guardarTelefonos, ErrorContactos } = require('../../services/contactosClientes');
const { errorTablaCliente } = require('../../utils/validaciones');

// ─── Tabla Clientes (DB + Excel import) ──────────────────────────────────────
async function importTablaClientes() {
  const filePath = path.join(__dirname, '../../../Tablas/Tabla_Clientes.xlsx');
  const wb = leerExcelOrigen(filePath);
  const ws = wb.Sheets[wb.SheetNames[0]];
  const raw = XLSX.utils.sheet_to_json(ws, { header: 1 });
  const headers = raw[0].map(h => (h || '').toString().trim());
  const records = [];
  for (const row of raw.slice(1)) {
    if (!row[0]) continue;
    const obj = {};
    headers.forEach((h, j) => { obj[h] = row[j] ?? null; });
    records.push({
      customerId:  String(obj['Customer_id'] || ''),
      nombre:      obj['Nombre']          || null,
      apellido:    obj['Apellido']        || null,
      genero:      obj['Genero']          || null,
      pais:        obj['Pais']            || null,
      ciudad:      obj['Ciudad']          || null,
      tipoCliente: obj['Tipo de Cliente'] || null,
      concatenar:  obj['Concatenar']      || null,
      referido:    obj['Referido']        || null,
    });
  }
  if (records.length > 0) {
    await TablaCliente.bulkCreate(records, {
      updateOnDuplicate: ['nombre', 'apellido', 'genero', 'pais', 'ciudad', 'tipoCliente', 'concatenar', 'referido'],
    });
  }
  return records.length;
}

router.get('/clients/tabla-clientes', asyncHandler(async (_req, res) => {
  const count = await TablaCliente.count();
  if (count === 0) await autoImportarSiDisponible(importTablaClientes);
  const rows = await TablaCliente.findAll({ order: [['customerId', 'DESC']] });
  res.json(rows);
}));

// Estado del servicio de cada cliente (pantallas, vencimiento, pagos y bajas)
router.get('/clients/tabla-clientes/servicio', asyncHandler(async (_req, res) => {
  res.json(await enCache('clientes-servicio', () => servicioClientes()));
}));

// Ficha única: todo lo de un cliente, leído de cada módulo
router.get('/clients/ficha/:customerId', asyncHandler(async (req, res) => {
  const ficha = await fichaCliente(req.params.customerId);
  if (!ficha) return res.status(404).json({ error: 'No hay ningún cliente con ese ID.' });
  res.json(ficha);
}));

router.get('/clients/tabla-clientes/next-id', asyncHandler(async (_req, res) => {
  const all = await TablaCliente.findAll({ attributes: ['customerId'] });
  const nums = all.map(r => parseInt(r.customerId, 10)).filter(n => !isNaN(n));
  const next = nums.length > 0 ? Math.max(...nums) + 1 : 1;
  res.json({ nextId: String(next) });
}));

router.post('/clients/tabla-clientes/import', asyncHandler(async (_req, res) => {
  const count = await importTablaClientes();
  res.json({ message: `${count} clientes importados desde Excel` });
}));

// Teléfonos desde los contactos del celular (el archivo se lee en el navegador)
router.get('/clients/tabla-clientes/telefonos', asyncHandler(async (_req, res) => {
  res.json(await telefonosCuenta());
}));

router.post('/clients/tabla-clientes/telefonos', asyncHandler(async (req, res) => {
  try { res.json(await guardarTelefonos({ cambios: req.body?.cambios, deshacer: req.body?.deshacer === true })); }
  catch (e) { if (e instanceof ErrorContactos) return res.status(e.status).json({ error: e.message }); throw e; }
}));

const CAMPOS_TABLA_CLIENTE = ['customerId', 'nombre', 'apellido', 'genero', 'pais', 'ciudad', 'tipoCliente', 'concatenar', 'referido', 'movil', 'canal'];
const camposTablaCliente = (body = {}) => {
  const out = {};
  for (const f of CAMPOS_TABLA_CLIENTE) {
    if (body[f] === undefined) continue;
    out[f] = body[f] == null ? null : String(body[f]).trim();
  }
  return out;
};

router.post('/clients/tabla-clientes', asyncHandler(async (req, res) => {
  const data = camposTablaCliente(req.body);
  const errorValidacion = errorTablaCliente(data, { nueva: true });
  if (errorValidacion) return res.status(400).json({ error: errorValidacion });
  if (await TablaCliente.findByPk(data.customerId)) {
    return res.status(409).json({ error: `Ya existe un cliente con el ID "${data.customerId}". Recarga el formulario para tomar el siguiente.` });
  }
  const record = await TablaCliente.create(data);
  res.status(201).json(record);
}));

router.put('/clients/tabla-clientes/:customerId', asyncHandler(async (req, res) => {
  const record = await TablaCliente.findByPk(req.params.customerId);
  if (!record) return res.status(404).json({ error: 'Cliente no encontrado' });
  const data = camposTablaCliente(req.body);
  delete data.customerId; // el ID es la clave: no se cambia desde la edición
  const errorValidacion = errorTablaCliente(data, { customerId: req.params.customerId });
  if (errorValidacion) return res.status(400).json({ error: errorValidacion });
  await record.update(data);
  res.json(record);
}));

// Renombrar un cliente en todos los módulos (Clientes, Pagos, Equipos, Bajas, Planificador)
router.get('/clients/renombrar/:customerId', asyncHandler(async (req, res) => {
  try { res.json(await impactoRenombrar(req.params.customerId)); }
  catch (e) { if (e instanceof ErrorRenombrar) return res.status(e.status).json({ error: e.message }); throw e; }
}));

router.put('/clients/renombrar/:customerId', asyncHandler(async (req, res) => {
  try {
    const r = await renombrarCliente({ customerId: req.params.customerId, nombre: req.body?.nombre, apellido: req.body?.apellido, usuarioEmail: req.user?.email });
    res.json(r);
  } catch (e) { if (e instanceof ErrorRenombrar) return res.status(e.status).json({ error: e.message }); throw e; }
}));

router.delete('/clients/tabla-clientes/:customerId', asyncHandler(async (req, res) => {
  await TablaCliente.destroy({ where: { customerId: req.params.customerId } });
  res.json({ message: 'Cliente eliminado' });
}));

// ============ CLIENTS CRUD ============
router.get('/clients', asyncHandler(async (_req, res) => {
  const clients = await Client.findAll({ order: [['createdAt', 'DESC']] });
  res.json(clients);
}));

router.get('/clients/:id', asyncHandler(async (req, res) => {
  const client = await Client.findByPk(req.params.id);
  if (!client) return res.status(404).json({ error: 'Cliente no encontrado' });
  res.json(client);
}));

router.post('/clients', asyncHandler(async (req, res) => {
  const { name, email, phone, cedula, customerId, estatus, observaciones } = req.body;
  if (!name) return res.status(400).json({ error: 'Nombre es requerido' });

  // Clientes son registros de suscriptores, no usuarios de la plataforma
  const hashed = await bcrypt.hash('no-login', 10);
  const client = await Client.create({
    name, email: email || `cliente_${Date.now()}@chikisdtv.local`, phone, cedula, customerId,
    password: hashed,
    role: 'user',
    estatus: estatus || 'Activo',
    observaciones
  });
  res.status(201).json(client);
}));

router.put('/clients/:id', asyncHandler(async (req, res) => {
  const updates = { ...req.body };
  if (updates.password) {
    updates.password = await bcrypt.hash(updates.password, 10);
  } else {
    delete updates.password;
  }
  await Client.update(updates, { where: { id: req.params.id } });
  const client = await Client.findByPk(req.params.id);
  res.json(client);
}));

router.delete('/clients/:id', asyncHandler(async (req, res) => {
  await Client.destroy({ where: { id: req.params.id } });
  res.json({ message: 'Cliente eliminado' });
}));

module.exports = router;
