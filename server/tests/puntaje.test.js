// El puntaje de Chiki: cuántas de las preguntas de puntajePreguntas.js entiende.
// No debe bajar: si un cambio lo baja, se ve aquí. Con VER_PUNTAJE=si lista las que falla.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.TZ = 'America/Bogota';
process.env.CREDENCIALES_KEY = 'clave-pruebas-puntaje';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chikis-puntaje-'));
process.env.DATABASE_PATH = path.join(dir, 'test.sqlite');

const sequelize = require('../config/database');
const { CuentaPadre, TablaCliente, Planificador, Venta, Baja } = require('../models');
const { preparar } = require('../bot/cerebro');
const { responder } = require('../bot');
const PRACTICA = require('./puntajePreguntas');
const RESERVA = require('./puntajeReserva');
const { daysFromNow: D } = require('../utils/dateUtils');

const MES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const T = [['1', 'Ana', 'Rojas'], ['2', 'Bruno', 'Diaz'], ['3', 'Celia', 'Paz'], ['4', 'Dario', 'Cano'], ['5', 'Elsa', 'Vega'], ['6', 'Fabio', 'Luna'], ['7', 'Gina', 'Soto']];

let conNlp = false;
before(async () => {
  await sequelize.sync();
  await CuentaPadre.bulkCreate([['M001', 40], ['M002', 5], ['M003', 90]].map(([cuentaId, d]) => ({ cuentaId, nombreUsuario: 'secreto', contrasena: 'secreta', fechaFin: D(d), credito: 14 })));
  await TablaCliente.bulkCreate(T.map(([customerId, nombre, apellido], i) => ({ customerId, nombre, apellido, movil: '3000000001', ciudad: i ? 'Bogota' : 'Quito', pais: i ? 'Colombia' : 'Ecuador' })));
  await Planificador.bulkCreate(T.map(([customerId, nombre, apellido], i) => ({ idPantalla: `M00${(i % 3) + 1}-${i + 1}`, cuentaId: `M00${(i % 3) + 1}`, customerId, nombre, apellido, nickname: `nk${i}`, pantallas: 1, duracionPlan: 1, duracionReal: D([3, 0, -4, 1, 20, 30, 9][i]), debe: i === 5, montoDebe: i === 5 ? 30000 : 0 })));
  await Venta.bulkCreate(T.map(([customerId, nombre, apellido], i) => ({ idVM: `V${i}`, customerId, nombre, apellido, nickname: `nk${i}`, fecha: D(-i * 9), anio: D(-i * 9).slice(0, 4), mes: MES[Number(D(-i * 9).slice(5, 7)) - 1], tipoPago: 'Renovacion', tipoPlan: 'Plan Mensual', precioVenta: 20000, medioPago: 'Nequi' })));
  await Baja.create({ idBaja: 'B1', customerId: '9', nombre: 'Hugo', nickname: 'hugo', fechaBaja: D(-3), motivo: 'Precio' });
  conNlp = await preparar();
});
after(async () => { await sequelize.close(); fs.rmSync(dir, { recursive: true, force: true }); });

// Qué entendió, con los nombres que usa la lista
function entendio(r) {
  if (r.partes) return r.partes.map(p => p.intencion || 'NADA').join('+');
  if (r.propuesta || r.accion || /^(registrar|marcar|recordar|recordatorio)/.test(r.intencion || '')) return 'ACCION';
  if (r.accesos) return 'ACCESOS';
  if (r.intencion === 'limite') return 'NO';
  if (r.intencion === 'por_aprender') return 'NADA'; // dice que no lo hace
  return r.intencion || 'NADA';
}

test('entiende las preguntas de siempre', async () => {
  const grupos = [PRACTICA, RESERVA].map(l => ({ l, si: 0, de: l.length, inventa: 0, mal: [] }));
  let id = 1000;
  for (const g of grupos) for (const [pregunta, espera] of g.l) {
    let r; try { r = await responder(pregunta, { id: id++, email: 'a@test.com' }); } catch (e) { r = { intencion: `ERROR ${e.message}` }; }
    const dijo = entendio(r);
    if (espera.split('|').includes(dijo)) { g.si += 1; continue; }
    if (dijo !== 'NADA') g.inventa += 1; // peor que decir "no entendí": contestó otra cosa
    g.mal.push(`${pregunta} → ${dijo} (era ${espera}) :: ${String(r.texto).slice(0, 110)}`);
  }
  const [practica, reserva] = grupos, pct = (g) => (g.si / g.de) * 100;
  console.log(`[PUNTAJE] práctica ${practica.si}/${practica.de} (otra cosa: ${practica.inventa}) · reserva ${reserva.si}/${reserva.de} (otra cosa: ${reserva.inventa})`);
  if (process.env.VER_PUNTAJE) for (const [n, g] of [['P', practica], ['R', reserva]]) for (const m of g.mal) console.log(`[MAL ${n}] ${m}`);
  // Con los dos motores (así corre en el servidor). Si un cambio lo sube, sube también el mínimo
  if (!conNlp) return;
  assert.ok(pct(practica) >= 96, `la práctica bajó a ${pct(practica).toFixed(1)}%`);
  assert.ok(pct(reserva) >= 77, `la reserva bajó a ${pct(reserva).toFixed(1)}%`);
  assert.ok(reserva.inventa <= 10, `contesta otra cosa en ${reserva.inventa} de la reserva`);
});

test('"¿quién es el que más me debe?" dice quién, sumando todas sus pantallas', async () => {
  const pedir = (t) => responder(t, { id: 1, email: 'a@test.com' });
  assert.match((await pedir('quien es el que mas me debe')).texto, /^Quien te debe es Fabio Luna: \$30\.000\./);
  // Celia debe menos en cada pantalla, pero más en total
  await Planificador.bulkCreate([20000, 25000].map((montoDebe, i) => ({ idPantalla: `M003-${8 + i}`, cuentaId: 'M003', customerId: '3', nombre: 'Celia', apellido: 'Paz', nickname: `cp${i}`, pantallas: 1, duracionPlan: 1, duracionReal: D(5), debe: true, montoDebe })));
  require('../utils/cacheDashboard').invalidarCache();
  const r = await pedir('quien es el que mas me debe');
  assert.match(r.texto, /^Quien más te debe es Celia Paz: \$45\.000\. En total son /);
  assert.deepEqual(r.filas.map(f => f.titulo), ['Celia Paz', 'Fabio Luna']);
  assert.match((await pedir('quien me debe menos')).texto, /^Quien menos te debe es Fabio Luna/);
  assert.doesNotMatch((await pedir('quien me debe')).texto, /Quien (más|menos)/);
});
