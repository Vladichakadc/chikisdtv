// Renombrar un cliente desde Pagos cambia el nombre en todos los módulos.
const { test, before, after, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.TZ = 'America/Bogota';
const dbFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'chikis-renombrar-')), 'test.sqlite');
process.env.DATABASE_PATH = dbFile;

const sequelize = require('../config/database');
const { TablaCliente, Venta, VentaEquipo, Baja, Planificador, PlanificadorCambio } = require('../models');
const { renombrarCliente, impactoRenombrar, ErrorRenombrar } = require('../services/renombrarCliente');
const { deshacerCambio } = require('../services/historialPlanificador');

before(async () => {
  await sequelize.sync();
  await TablaCliente.create({ customerId: '100', nombre: 'Ana', apellido: 'Peres', concatenar: 'AnaPeres' });
  await Venta.bulkCreate([
    { idVM: 'VM1', customerId: '100', nombre: 'Ana', apellido: 'Peres', fecha: '2026-10-01' },
    { idVM: 'VM2', customerId: '100', nombre: 'ana', apellido: null, fecha: '2026-11-01' },
    { idVM: 'VM3', customerId: '200', nombre: 'Otro', apellido: 'Cliente', fecha: '2026-11-01' },
  ]);
  await VentaEquipo.create({ idVM: 'VE1', customerId: '100', nombre: 'Ana', apellido: 'Peres' });
  await Baja.create({ idBaja: 'BAJA01', customerId: '100', nombre: 'Ana', apellido: 'Peres' });
  await Planificador.create({ idPantalla: 'M001-1', cuentaId: 'M001', customerId: '100', nombre: 'Ana', apellido: 'Peres', nickname: 'Ana Sala' });
});

after(async () => { await sequelize.close(); fs.rmSync(path.dirname(dbFile), { recursive: true, force: true }); });

describe('renombrar cliente', () => {
  test('el impacto cuenta los registros de cada módulo', async () => {
    const r = await impactoRenombrar('100');
    assert.equal(r.nombre, 'Ana');
    assert.equal(r.total, 6);
    assert.deepEqual(Object.fromEntries(r.modulos.map(m => [m.clave, m.registros])),
      { tablaClientes: 1, pagos: 2, ventasEquipos: 1, bajas: 1, planificador: 1 });
  });

  test('cambia nombre y apellido en todas las tablas y solo de ese cliente', async () => {
    const r = await renombrarCliente({ customerId: '100', nombre: '  Ana  María ', apellido: 'Pérez' });
    assert.equal(r.nombre, 'Ana María');
    assert.equal(r.total, 6);
    for (const M of [Venta, VentaEquipo, Baja, Planificador, TablaCliente]) {
      const filas = await M.findAll({ where: { customerId: '100' } });
      for (const f of filas) { assert.equal(f.nombre, 'Ana María'); assert.equal(f.apellido, 'Pérez'); }
    }
    assert.equal((await TablaCliente.findByPk('100')).concatenar, 'Ana MaríaPérez');
    assert.equal((await Venta.findByPk('VM3')).nombre, 'Otro');
  });

  test('el cambio del Planificador queda en el historial y se puede deshacer', async () => {
    const cambio = await PlanificadorCambio.findOne({ where: { idPantalla: 'M001-1' }, order: [['id', 'DESC']] });
    assert.ok(cambio);
    await deshacerCambio(cambio.id);
    assert.equal((await Planificador.findByPk('M001-1')).nombre, 'Ana');
  });

  test('rechaza nombre vacío y clientes inexistentes', async () => {
    await assert.rejects(renombrarCliente({ customerId: '100', nombre: '  ', apellido: 'X' }), ErrorRenombrar);
    await assert.rejects(renombrarCliente({ customerId: '999', nombre: 'Nadie', apellido: '' }), e => e.status === 404);
  });
});
