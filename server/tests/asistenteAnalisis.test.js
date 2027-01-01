// Bajas, fallas y finanzas: lo que dice Chiki contra el servicio que usa cada
// página, con los mismos datos.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.TZ = 'America/Bogota';
process.env.CREDENCIALES_KEY = 'clave-pruebas-analisis';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chikis-analisis-'));
process.env.DATABASE_PATH = path.join(dir, 'test.sqlite');

const sequelize = require('../config/database');
const M = require('../models');
const { responder } = require('../bot');
const { analisisBajas } = require('../services/analisisBajas');
const { analisisFinanciero } = require('../services/finanzas');
const { mesesCorridos } = require('../utils/corridos');
const { calcularDashboardBi } = require('../services/dashboardBi');
const { planFinanciero } = require('../services/planFinanciero');
const { daysFromNow: D } = require('../utils/dateUtils');
const { cop } = require('../bot/texto');

const MES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const atras = (k, d = 10) => { const h = new Date(); return new Date(h.getFullYear(), h.getMonth() - k, d).toLocaleDateString('en-CA'); };
const de = (fecha) => ({ fecha, anio: fecha.slice(0, 4), mes: MES[Number(fecha.slice(5, 7)) - 1] });
const N = ['Ana Rojas', 'Bruno Diaz', 'Celia Paz', 'Dario Cano', 'Elsa Vega', 'Fabio Luna', 'Gina Soto', 'Hugo Mora'].map(x => x.split(' '));
const persona = (i) => ({ customerId: String(i + 1), nombre: N[i][0], apellido: N[i][1], nickname: `nk${i}` });
const pedir = (t) => responder(t, { id: 1, email: 'a@test.com' });
const dice = async (q, ...textos) => { const r = await pedir(q), todo = `${r.texto} ${(r.filas || []).map(f => `${f.titulo}: ${f.detalle}`).join(' | ')}`; for (const t of textos) assert.ok(todo.includes(t), `${q}\n  falta: ${t}\n  dijo: ${todo}`); return r; };

before(async () => {
  await sequelize.sync();
  await M.CuentaPadre.bulkCreate(['M001', 'M002'].map((cuentaId, i) => ({ cuentaId, nombreUsuario: 'secreto', contrasena: 'secreta', fechaFin: D(30 + i), credito: 14 })));
  await M.TablaCliente.bulkCreate(N.map((_, i) => ({ customerId: String(i + 1), nombre: N[i][0], apellido: N[i][1], movil: '300' })));
  await M.Planificador.bulkCreate([0, 1, 2, 3].map(i => ({ ...persona(i), idPantalla: `M00${(i % 2) + 1}-${i < 2 ? 1 : 2}`, cuentaId: `M00${(i % 2) + 1}`, pantallas: 1, duracionPlan: 1, duracionReal: D(i * 20 - 3) })));
  let k = 0;
  const ventas = [];
  for (let m = 14; m >= 1; m--) for (let i = 0; i < 8; i++) if (i < 4 || m > 5) ventas.push({ idVM: `V${++k}`, ...persona(i), ...de(atras(m)), tipoPago: m === 14 ? 'Activacion Pantalla' : 'Renovacion', tipoPlan: 'Plan Mensual', precioVenta: 20000 + i * 1000, medioPago: 'Nequi' });
  ventas.push({ idVM: 'VA', ...persona(4), ...de(atras(1, 20)), tipoPago: 'Renovacion', tipoPlan: 'Plan Anual', precioVenta: 140000, medioPago: 'Nequi' });
  await M.Venta.bulkCreate(ventas);
  const baja = (i, fechaBaja, x) => ({ idBaja: `BAJA${i}`, ...persona(i), ...de(fechaBaja), fechaBaja, tipoPlan: 'Plan Mensual', devolucion: 'NO', ...x });
  await M.Baja.bulkCreate([
    baja(4, atras(4, 20), { pantallas: 2, motivo: 'Precio alto', tipoPantalla: 'Dedicada', devolucion: 'SI' }), // volvió con el plan anual
    baja(5, atras(3, 20), { pantallas: 1, motivo: 'Problemas de señal', tipoPantalla: 'Compartida' }),
    baja(6, atras(2, 20), { pantallas: 3, motivo: null, tipoPantalla: 'Compartida' }),
    baja(7, atras(13, 20), { pantallas: 5, motivo: 'Precio alto', tipoPantalla: 'Dedicada' }), // hace más de 12 meses cualquier día en que se corra: no entra en los últimos 12
  ]);
  await M.FallaCuenta.bulkCreate([
    { cuentaId: 'M001', fecha: D(-5), tipo: 'Sin señal', pantallas: 2, clientes: '["1","3"]' },
    { cuentaId: 'M002', fecha: D(-2), tipo: 'Pantalla negra', customerId: '2', cliente: 'Bruno Diaz', idPantalla: 'M002-1', pantallas: 1, clientes: '["2"]' },
    { cuentaId: 'M002', fecha: D(-30), tipo: 'Se congela', customerId: '2', cliente: 'Bruno Diaz', idPantalla: 'M002-1', pantallas: 1, clientes: '["2"]', solucionada: D(-29), causa: 'Servidor del proveedor', solucion: 'Se cambió de servidor' },
    { cuentaId: 'M001', fecha: atras(3, 12), tipo: 'Sin señal', pantallas: 2, clientes: '["6"]', solucionada: atras(3, 13) },
  ]);
  await M.CostoPantalla.bulkCreate([...Array(14)].map((_, m) => ({ idCosto: `C${m}`, ...de(atras(m + 1, 5)), creditos: 100, itemQuantity: 1, costoCOP: 60000, impuesto4x100COP: 240, costoUSD: 15, trm: 4000 })));
  await M.VentaEquipo.bulkCreate([{ idVM: 'E1', ...persona(0), ...de(atras(2, 8)), tipoFire: 'Fire TV Stick', itemQuantity: 1, precioVenta: 200000, costo: 150000 }]);
  await M.GastoFijo.create({ nombre: 'Internet', monto: 50000, cadaMeses: 1, dia: 5, categoria: 'Otros', desde: atras(13).slice(0, 7) });
});
after(async () => { await sequelize.close(); fs.rmSync(dir, { recursive: true, force: true }); });

test('bajas: las mismas cifras de los últimos 12 meses que la página', async () => {
  const { resumen: r } = (await analisisBajas()).porPeriodo.ultimos12;
  assert.equal(r.bajas, 3);
  await dice('¿cuántas pantallas perdí por bajas?', `${r.pantallas} pantallas, en ${r.bajas} bajas`);
  await dice('¿por qué se van los clientes?', `de ${r.bajas} bajas`);
  await dice('¿cuánta plata perdí por las bajas?', `hubo ${r.bajas} bajas, que sumaban ${cop(r.ingresoPerdido)}`);
  await dice('¿quiénes devolvieron el equipo?', '1 cliente devolvió el equipo', 'Elsa Vega');
  await dice('¿cuántos clientes volvieron?', 'Volvió 1 cliente', 'Elsa Vega');
  await dice('bajas por tipo de cliente', '"Compartida": 2 de 3');
  await dice('¿cuántas bajas no tienen motivo?', '1 de 3 bajas', 'Gina Soto');
  await dice('¿quién se fue en los últimos 6 meses?', '3 bajas', 'Elsa Vega');
  await dice('¿cuántas bajas hay en total?', '4 bajas en todo el historial');
});
test('bajas: de un cliente, y las que llegaron tras una falla', async () => {
  await dice('¿por qué se fue Fabio Luna?', atras(3, 20), 'Problemas de señal');
  await dice('¿cuándo se fue Elsa Vega?', atras(4, 20));
  await dice('¿se van clientes por las fallas?', '1 de 3 bajas', 'no prueba que se fueran por eso', 'Fabio Luna: Sin señal; se fue 8 días después');
  assert.equal((await pedir('¿qué porcentaje de clientes se va cada mes?')).intencion, 'abandono');
});
test('fallas: quién las sufre, desde cuándo y qué se hizo', async () => {
  await dice('¿cuántos clientes están afectados hoy?', '3 pantallas afectadas por 2 fallas abiertas, de 3 clientes');
  await dice('¿qué clientes reportan más fallas?', 'Bruno Diaz, con 2 reportes');
  await dice('¿desde cuándo está fallando la M001?', D(-5), '5 días');
  await dice('¿qué solución se le dio a la falla de M002?', 'Se cambió de servidor', 'Servidor del proveedor');
  await dice('¿cuántas fallas sin causa hay?', '3 fallas no tienen causa anotada');
  await dice('¿qué cuenta debería cambiar por tantas fallas?', 'Ninguna cuenta llega a 3 fallas');
});
test('finanzas: total, costos, lo que queda y retorno', async () => {
  const f = await analisisFinanciero({}), meses = (await planFinanciero()).meses.filter(m => !m.parcial);
  await dice('¿cuánto he ganado en total?', cop(f.totales.ingresos), cop(f.totales.ganancia));
  await dice('ganancia por año', ...f.anual.map(a => cop(a.ingresos)));
  await dice('¿cuánto gasté el mes pasado?', cop(f.serie.filter(m => !m.parcial).at(-1).costos));
  await dice('¿cuánto me queda después de gastos?', cop(meses.at(-1).real));
  await dice('¿cuánto gano por cada peso que invierto?', `$${String(f.retorno.porPeso).replace('.', ',')}`);
  await dice('¿cuánto me pagaron por adelantado?', cop(f.distribuido.porServir));
  const doce = mesesCorridos(f.serie, ['ingresos', 'impuesto'], new Date().toLocaleDateString('en-CA').slice(0, 7)).slice(-12), de12 = (k) => doce.reduce((s, m) => s + m[k], 0);
  await dice('estado de resultados', cop(de12('ingresos')), `Impuesto 4x1000: ${cop(de12('impuesto'))}`);
  await dice('¿de cuántos clientes dependo?', 'El 20% de tus clientes (2 de 8)');
});
test('finanzas: ingreso recurrente, valor de un cliente y riesgo, como en la página', async () => {
  const b = await calcularDashboardBi();
  await dice('¿cuál es mi ingreso recurrente?', cop(b.kpis.mrrActual), cop(b.kpis.arrActual));
  await dice('¿cuánto vale un cliente?', cop(b.ltv.ltvPromedio), cop(b.ltv.arpuMensualLtv));
  await dice('¿cuánta plata está en riesgo?', `${b.clientesEnRiesgoResumen.total} client`, cop(b.ltv.valorEnRiesgo));
});
test('ninguna respuesta trae accesos', async () => {
  for (const q of ['fallas de la cuenta M001', '¿desde cuándo está fallando la M001?', '¿cuántos clientes están afectados hoy?', 'estado de resultados']) assert.doesNotMatch(JSON.stringify(await pedir(q)), /secret[oa]/);
});
