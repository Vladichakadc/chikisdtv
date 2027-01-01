// Copia automática diaria de la base de datos, en `backups/diarias` junto al
// archivo SQLite (en Railway, dentro del volumen: sobrevive a los despliegues).
//
// Se revisa al arrancar y cada hora si ya existe la copia de hoy: si el
// servidor estaba caído o la copia falló, se hace en la siguiente revisión.
// Cada copia se verifica antes de guardarla y solo entonces se borran las viejas.
//
// Protege de borrados, importaciones equivocadas y daños en los datos. NO
// protege de perder el volumen completo: para eso hay que descargarlas.
const fs = require('fs');
const path = require('path');
const sqlite3 = require('sqlite3');
const sequelize = require('../config/database');
const { todayStr } = require('../utils/dateUtils');

const DB = path.resolve(sequelize.options.storage);
const DIR = path.join(path.dirname(DB), 'backups', 'diarias');
const DIARIAS = 14;
const MENSUALES = 6;
const NOMBRE = /^chikisdtv-(\d{4}-\d{2}-\d{2})\.sqlite$/;
let enCurso = null;
let ultimoError = null;

function listarCopias() {
  if (!fs.existsSync(DIR)) return [];
  return fs.readdirSync(DIR).filter(n => NOMBRE.test(n)).sort().reverse()
    .map(nombre => ({ nombre, fecha: nombre.match(NOMBRE)[1], bytes: fs.statSync(path.join(DIR, nombre)).size }));
}

// Ruta de una copia existente, o null. Se arma con el nombre leído del disco,
// nunca con el texto recibido.
function rutaDeCopia(nombre) {
  const copia = listarCopias().find(c => c.nombre === nombre);
  return copia ? path.join(DIR, copia.nombre) : null;
}

// Fechas que se conservan: las últimas 14 y la primera de cada uno de los últimos 6 meses
function fechasAConservar(fechas) {
  const orden = [...fechas].sort();
  const primeraDelMes = new Map();
  for (const f of orden) if (!primeraDelMes.has(f.slice(0, 7))) primeraDelMes.set(f.slice(0, 7), f);
  return new Set([...orden.slice(-DIARIAS), ...[...primeraDelMes.values()].slice(-MENSUALES)]);
}

// Abre el archivo aparte, en solo lectura, y comprueba que está sano y es de esta app
function verificar(archivo) {
  return new Promise((resolve, reject) => {
    const db = new sqlite3.Database(archivo, sqlite3.OPEN_READONLY, (e) => {
      if (e) return reject(e);
      const fin = (err) => db.close(() => (err ? reject(err) : resolve()));
      db.get('PRAGMA integrity_check', (e1, r) => {
        if (e1 || r?.integrity_check !== 'ok') return fin(e1 || new Error('la copia no pasó la verificación'));
        db.get('SELECT COUNT(*) n FROM clients', fin);
      });
    });
  });
}

async function crear(fecha) {
  fs.mkdirSync(DIR, { recursive: true });
  const { bavail, bsize } = fs.statfsSync(DIR);
  if (bavail * bsize < fs.statSync(DB).size * 2) throw new Error('no hay espacio suficiente en el disco');
  const destino = path.join(DIR, `chikisdtv-${fecha}.sqlite`);
  const temporal = `${destino}.tmp`;
  fs.rmSync(temporal, { force: true }); // resto de un intento interrumpido
  try {
    // VACUUM INTO copia un estado consistente (incluido el WAL) con la app en uso
    await sequelize.query(`VACUUM INTO '${temporal.replace(/'/g, "''")}'`);
    await verificar(temporal);
    fs.renameSync(temporal, destino);
  } catch (e) {
    fs.rmSync(temporal, { force: true });
    throw e;
  }
  const copias = listarCopias();
  const conservar = fechasAConservar(copias.map(c => c.fecha));
  for (const c of copias) if (!conservar.has(c.fecha)) fs.rmSync(path.join(DIR, c.nombre));
}

// Hace la copia de hoy si falta. Nunca lanza: el fallo queda en estadoCopias()
function copiaDelDia() {
  const hoy = todayStr();
  if (enCurso || listarCopias()[0]?.fecha === hoy) return enCurso || Promise.resolve();
  enCurso = crear(hoy)
    .then(() => { ultimoError = null; console.log(`[COPIA] Copia diaria lista: ${hoy}`); })
    .catch((e) => { ultimoError = e.message; console.error('[COPIA] No se pudo hacer la copia diaria:', e.message); })
    .finally(() => { enCurso = null; });
  return enCurso;
}

// Para antes de corregir datos en bloque: lanza si hoy no hay copia
async function asegurarCopiaDeHoy() {
  await copiaDelDia();
  if (listarCopias()[0]?.fecha !== todayStr()) throw new Error(`sin copia de seguridad de hoy (${ultimoError || 'motivo desconocido'})`);
}

const estadoCopias = () => ({ hoy: todayStr(), copias: listarCopias(), error: ultimoError, diarias: DIARIAS, mensuales: MENSUALES });

function programarCopias() {
  copiaDelDia();
  setInterval(copiaDelDia, 60 * 60 * 1000).unref();
}

// Restauración, solo por variable de entorno (igual que ADMIN_RESET_PASSWORD):
// RESTAURAR_COPIA=2026-12-25 y redesplegar. Corre ANTES de abrir la base. La
// actual se aparta, no se borra. Cada fecha se restaura una sola vez aunque el
// servidor reinicie con la variable puesta; vaciarla permite repetirla.
async function restaurarSiSePidio() {
  const marca = path.join(DIR, 'restaurada.txt');
  const fecha = (process.env.RESTAURAR_COPIA || '').trim();
  if (!fecha) return fs.rmSync(marca, { force: true });
  if (fs.existsSync(marca) && fs.readFileSync(marca, 'utf8') === fecha) {
    return console.warn(`[COPIA] La copia ${fecha} ya se restauró — vacía RESTAURAR_COPIA en Railway`);
  }
  const origen = rutaDeCopia(`chikisdtv-${fecha}.sqlite`);
  if (!origen) return console.error(`[COPIA] RESTAURAR_COPIA ignorada: no existe la copia ${fecha}`);
  try { await verificar(origen); } catch (e) {
    return console.error(`[COPIA] RESTAURAR_COPIA ignorada: la copia ${fecha} está dañada (${e.message})`);
  }
  const nueva = `${DB}.restaurando`;
  fs.copyFileSync(origen, nueva);
  fs.writeFileSync(marca, fecha);
  const apartada = path.join(DIR, `antes-de-restaurar-${Date.now()}.sqlite`);
  // Con su WAL: puede tener cambios que aún no están en el archivo principal
  for (const s of ['-wal', '-shm', '']) if (fs.existsSync(DB + s)) fs.renameSync(DB + s, apartada + s);
  fs.renameSync(nueva, DB);
  console.warn(`[COPIA] Base restaurada desde ${fecha}. La anterior quedó en ${apartada} — vacía RESTAURAR_COPIA en Railway`);
}

module.exports = { programarCopias, copiaDelDia, asegurarCopiaDeHoy, estadoCopias, rutaDeCopia, fechasAConservar, restaurarSiSePidio, DIR };
