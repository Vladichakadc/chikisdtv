// Zona horaria Colombia — debe preceder a cualquier operación de fecha
process.env.TZ = 'America/Bogota';
require('dotenv').config({ quiet: true });
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { archivosComprimidos, comprimirRespuestas } = require('./middleware/comprimir');
const bcrypt = require('bcryptjs');
const path = require('path');
const fs = require('fs');
const sequelize = require('./config/database');
const { Client, Plan, CostoPantalla, Planificador, Recordatorio, FallaCuenta, TablaCliente, MetaMes } = require('./models');
const { withRLS } = require('./middleware/rlsContext');

const authRoutes = require('./routes/auth');
const adminRoutes = require('./routes/admin');
const widgetRoutes = require('./routes/widget');
const { autoFixCuentaIdMismatches, normalizeDuracionPlan, ensurePantallasCuentasPadre } = require('./services/planificadorImportService');
const { ensureVentasEquiposSchema } = require('./utils/ensureVentasEquiposSchema');
const { ensureModelColumns, dropStaleBackupTables } = require('./utils/ensureModelColumns');
const { ensureIndexes } = require('./utils/ensureIndexes');
const { migrarCredenciales } = require('./services/migrarCredenciales');
const { programarCopias, restaurarSiSePidio, asegurarCopiaDeHoy } = require('./services/copiasDiarias');
const { recuperarFechasDeuda } = require('./services/fechaDeuda');
const { unificarMediosPago } = require('./utils/medioPago');
const { unificarTiposGuardados } = require('./utils/tipoCliente');

const app = express();
const PORT = process.env.PORT || 4000;

// Railway (y cualquier PaaS) pone un proxy delante: confiar en el primer salto
// para que req.ip sea la IP real del cliente y express-rate-limit no mezcle a
// todos los usuarios bajo la IP del proxy (error ERR_ERL_UNEXPECTED_X_FORWARDED_FOR).
app.set('trust proxy', 1);

app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors());
app.use(comprimirRespuestas);
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
// Express 5 deja req.body sin definir cuando la petición no trae cuerpo, y las
// rutas lo leen directo: sin esto, una petición vacía daría un error 500.
app.use((req, _res, next) => { req.body ??= {}; next(); });
app.use(withRLS);

app.get('/health', (req, res) => res.json({ status: 'ok', app: 'ChikisdTV', time: new Date().toISOString() }));
app.get('/api/health', (req, res) => res.json({ status: 'ok', app: 'ChikisdTV', time: new Date().toISOString() }));

app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/widget', widgetRoutes);

// Sirve el frontend en producción.
// Doble condición: NODE_ENV=production O la carpeta dist existe (Railway no siempre
// inyecta NODE_ENV aunque sí construya el frontend).
const distPath = path.join(__dirname, '..', 'client', 'dist');
const indice = path.join(distPath, 'index.html');
const serveStatic = process.env.NODE_ENV === 'production' || fs.existsSync(distPath);

if (serveStatic) {
  // Los archivos de assets llevan una huella en el nombre: si cambian, cambia el
  // nombre, así que el navegador los guarda. Uno que ya no existe (quedó de la
  // versión anterior) responde 404: con la página en su lugar, la pantalla quedaba en blanco.
  app.use('/assets', archivosComprimidos(path.join(distPath, 'assets')), express.static(path.join(distPath, 'assets'), { immutable: true, maxAge: '1y' }), (_req, res) => res.set('Cache-Control', 'no-store').status(404).end());
  // La página siempre se confirma con el servidor: una guardada pediría archivos viejos
  app.use(express.static(distPath, { setHeaders: (res, f) => { if (f === indice) res.set('Cache-Control', 'no-cache'); } }));
  // Se lee una sola vez al arrancar (cada despliegue reinicia el servidor), en
  // vez de ir al disco en cada visita.
  if (fs.existsSync(indice)) {
    const html = fs.readFileSync(indice, 'utf8');
    app.get('/{*ruta}', (req, res) => res.set('Cache-Control', 'no-cache').type('html').send(html));
  } else {
    console.error('[ERROR] Falta client/dist/index.html: la pantalla no está compilada.');
  }
}

app.use((err, req, res, next) => {
  // Datos mal formados o demasiado grandes: es la petición, no una falla del servidor
  if (err.status >= 400 && err.status < 500) return res.status(err.status).json({ error: 'La solicitud no se pudo leer.' });
  console.error('[ERROR]', err);
  res.status(500).json({ error: 'Error interno del servidor' });
});

async function seedAdminAndPlans() {
  const adminExists = await Client.findOne({ where: { email: 'admin@chikisdtv.com' } });
  if (!adminExists) {
    const hashed = await bcrypt.hash('admin123', 10);
    await Client.create({
      name: 'Administrador',
      email: 'admin@chikisdtv.com',
      password: hashed,
      role: 'admin',
      estatus: 'Activo',
      customerId: 'ADMIN001'
    });
    console.log('[SEED] Admin creado: admin@chikisdtv.com / admin123');
  }

  const planCount = await Plan.count();
  if (planCount === 0) {
    await Plan.bulkCreate([
      { nombre: '1 Pantalla', precio: 8000, duracionDias: 30, numeroPantallas: 1, descripcion: 'Plan mensual 1 pantalla', activo: true },
      { nombre: '2 Pantallas', precio: 12000, duracionDias: 30, numeroPantallas: 2, descripcion: 'Plan mensual 2 pantallas', activo: true },
      { nombre: '3 Pantallas', precio: 16000, duracionDias: 30, numeroPantallas: 3, descripcion: 'Plan mensual 3 pantallas', activo: true },
      { nombre: 'Anual 1 Pantalla', precio: 80000, duracionDias: 365, numeroPantallas: 1, descripcion: 'Plan anual 1 pantalla', activo: true }
    ]);
    console.log('[SEED] Planes iniciales creados');
  }
}

// Reseteo de emergencia de la contraseña admin, controlado por variables de
// entorno. Uso: definir ADMIN_RESET_PASSWORD (y opcionalmente ADMIN_RESET_EMAIL)
// en Railway, redeployar, ingresar, y luego VACIAR las variables. Sin
// ADMIN_RESET_EMAIL se resetean todas las cuentas con role='admin'.
async function emergencyAdminPasswordReset() {
  const newPassword = (process.env.ADMIN_RESET_PASSWORD || '').trim();
  if (!newPassword) return;
  if (newPassword.length < 6) {
    console.warn('[RESET] ADMIN_RESET_PASSWORD ignorada: debe tener al menos 6 caracteres');
    return;
  }
  const email = (process.env.ADMIN_RESET_EMAIL || '').trim();
  const where = email ? { email, role: 'admin' } : { role: 'admin' };
  const admins = await Client.findAll({ where });
  if (admins.length === 0) {
    console.warn(`[RESET] No se encontró ninguna cuenta admin${email ? ` con email ${email}` : ''}`);
    return;
  }
  const hashed = await bcrypt.hash(newPassword, 10);
  for (const a of admins) {
    await a.update({ password: hashed, mustChangePassword: false, passwordLastChanged: new Date(), estatus: 'Activo' });
  }
  console.warn(`[RESET] Contraseña admin reseteada para: ${admins.map(a => a.email).join(', ')} — vacía ADMIN_RESET_PASSWORD en Railway`);
}

async function seedDevicesFromVentas() {
  const { VentaEquipo, Client, Device } = require('./models');
  const { Op } = require('sequelize');

  const count = await Device.count();
  if (count > 0) return; // Si ya hay dispositivos, no migramos para no duplicar

  console.log('[SEED] Buscando equipos históricos en Ventas Equipos para poblar Inventario...');
  const ventasEquipos = await VentaEquipo.findAll();

  let creados = 0;
  for (const v of ventasEquipos) {
    if (!v.customerId) continue;
    const client = await Client.findOne({ where: { customerId: v.customerId } });
    if (!client) continue;

    const macOId = v.idPantalla || v.nickname || `HIST-${v.idVM}`;
    
    // Helper function duplicate from ventasLicencia to map tipo
    let tipoMapeado = 'Otro';
    const t = (v.tipoFire || '').toLowerCase();
    if (t.includes('tv') || t.includes('fire') || t.includes('onn') || t.includes('stick') || t.includes('cube') || t.includes('pantalla')) tipoMapeado = 'Smart TV';
    else if (t.includes('pc') || t.includes('computador')) tipoMapeado = 'PC';
    else if (t.includes('celular') || t.includes('phone')) tipoMapeado = 'Celular';
    else if (t.includes('tablet')) tipoMapeado = 'Tablet';

    await Device.findOrCreate({
      where: { mac: macOId },
      defaults: {
        clientId: client.id,
        nombre: v.nickname || v.idPantalla || `Equipo ${v.idVM}`,
        tipo: tipoMapeado,
        mac: macOId,
        activo: v.estado !== 'Desactivado' && v.estado !== 'Baja'
      }
    });
    creados++;
  }
  if (creados > 0) console.log(`[SEED] Se migraron ${creados} dispositivos históricos al Inventario.`);
}

(async () => {
  try {
    await restaurarSiSePidio(); // antes de abrir la base
    await sequelize.authenticate();
    console.log('[DB] Conexión SQLite establecida');
    await sequelize.query('PRAGMA foreign_keys = ON');
    // WAL permite lecturas concurrentes mientras hay una escritura en curso
    // (imports de Excel, ediciones del planificador) sin bloquear el dashboard.
    await sequelize.query('PRAGMA journal_mode = WAL');
    await sequelize.query('PRAGMA synchronous = NORMAL');
    await sequelize.sync();
    // Un sync({ alter }) interrumpido por un redeploy deja tablas `_backup`
    // huérfanas que bloquean el arranque siguiente — se limpian primero.
    await dropStaleBackupTables('clients', 'costo_pantalla');
    // clients y costo_pantalla recibieron columnas nuevas después de su
    // creación inicial (p. ej. passwordLastChanged). ALTER dirigido e
    // idempotente en lugar de sync({ alter: true }), que en SQLite reconstruye
    // la tabla completa y puede dejar la BD a medias si el proceso muere.
    await ensureModelColumns(Client);
    await ensureModelColumns(CostoPantalla);
    // tabla_clientes ganó `canal` (por dónde llegó el cliente)
    await ensureModelColumns(TablaCliente);
    // planificador ganó montoDebeUSD (cartera en dólares) después de su creación
    const columnasPlan = await ensureModelColumns(Planificador);
    // Cortesía pasó de texto en alertaReal a columna propia: migración idempotente
    await sequelize.query("UPDATE planificador SET cortesia = 1 WHERE UPPER(TRIM(alertaReal)) = 'CORTESIA' AND (cortesia IS NULL OR cortesia = 0)");
    await sequelize.query('UPDATE planificador SET cortesia = 0 WHERE cortesia IS NULL');
    // Cuentas Padre es la única fuente de la contraseña: se cifran las que estén
    // en texto plano y se borran las copias que tenía cada pantalla.
    await migrarCredenciales();
    // El banco Nu se registra siempre como "NU" (llegaba también como "Nu" o "UN")
    const mediosUnificados = await unificarMediosPago(sequelize);
    if (mediosUnificados > 0) console.log(`[MIGRACION] ${mediosUnificados} pagos con medio "Nu"/"UN" quedaron como "NU".`);
    // "Debe desde": al estrenar la columna se recupera la fecha del historial
    if (columnasPlan.includes('debeDesde')) {
      const f = await recuperarFechasDeuda();
      console.log(`[MIGRACION] Fecha de deuda: ${f.recuperadas} recuperada(s) del historial, ${f.sinFecha} sin fecha conocida.`);
    }
    // recordatorios ganó `etapa` (secuencia de cobro antes / día / +3 días)
    await ensureModelColumns(Recordatorio);
    // fallas_cuenta ganó cliente, causa y solución (página Fallas y Soporte)
    await ensureModelColumns(FallaCuenta);
    // MetaMes ganó renovaciones y recuperados
    await ensureModelColumns(MetaMes);
    // ventas_equipos también ganó columnas tarde (costo, serial, garantia):
    // ALTER dirigido e idempotente — debe correr ANTES de seedDevicesFromVentas,
    // que hace el primer SELECT del modelo y falla si falta alguna columna.
    await ensureVentasEquiposSchema();
    // "Individual", "Familiar" y "Final" son el mismo tipo de cliente: todo queda como "Final".
    // Si falla, la app arranca igual y se vuelve a intentar en el próximo arranque.
    try {
      for (const c of await unificarTiposGuardados(sequelize, asegurarCopiaDeHoy)) console.log(`[MIGRACION] Tipo de cliente en ${c.tabla}: ${c.n} "${c.antes}" quedaron como "${c.ahora}".`);
    } catch (e) { console.error('[MIGRACION] No se pudo unificar el tipo de cliente:', e.message); }
    // Índices del comprobante/último pago y de recordatorios (idempotente)
    await ensureIndexes();
    console.log('[DB] Tablas sincronizadas');
    await seedAdminAndPlans();
    await emergencyAdminPasswordReset();
    await seedDevicesFromVentas();
    // Self-healing: corrige desalineamientos cuentaId/idPantalla en cada arranque,
    // garantizando que producción quede sana sin necesidad de scripts manuales.
    await autoFixCuentaIdMismatches();
    // Correcciones que antes corrían en CADA carga del Planificador (GET):
    // ahora una vez al arrancar y tras los cambios que las necesitan.
    await normalizeDuracionPlan();
    await ensurePantallasCuentasPadre();

    // Guarda referencia al servidor para graceful shutdown
    const server = app.listen(PORT, () => {
      console.log(`[CHIKISDTV] Servidor corriendo en http://localhost:${PORT}`);
      programarCopias();
      require('./bot/cerebro').preparar(); // aprende las frases sin demorar el arranque
      require('./bot/mapa').estudiarPaginas();
      require('./voz').comprobar();
    });

    // Graceful shutdown — Railway envía SIGTERM antes de redeployar.
    // Sin este handler, npm lo interpreta como error aunque el proceso haya
    // arrancado y respondido correctamente.
    const shutdown = (signal) => {
      console.log(`[CHIKISDTV] ${signal} recibido — cerrando servidor...`);
      server.close(() => {
        console.log('[CHIKISDTV] Servidor cerrado limpiamente.');
        process.exit(0);
      });
      setTimeout(() => process.exit(0), 10000); // fuerza salida tras 10 s
    };
    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT',  () => shutdown('SIGINT'));

  } catch (err) {
    console.error('[STARTUP ERROR]', err);
    process.exit(1);
  }
})();
