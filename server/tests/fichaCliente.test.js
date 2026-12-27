process.env.DATABASE_PATH = ':memory:';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test';
process.env.CREDENCIALES_KEY = process.env.CREDENCIALES_KEY || 'clave-de-prueba';
const { test, before } = require('node:test');
const assert = require('node:assert/strict');
const sequelize = require('../config/database');
const { Client, TablaCliente, Planificador, CuentaPadre, Venta, VentaEquipo, Baja, Device, FallaCuenta, AvisoFalla, OfertaRegreso, Recordatorio } = require('../models');
const { fichaCliente } = require('../services/fichaCliente');
const { daysFromNow } = require('../utils/dateUtils');

before(async () => {
  await sequelize.sync({ force: true });
  await TablaCliente.bulkCreate([
    { customerId: '1', nombre: 'Ana', apellido: 'Páez', movil: '3001112233', pais: 'Colombia', referido: '2' },
    { customerId: '2', nombre: 'Beto', apellido: 'Ruiz' }, { customerId: '11', nombre: 'Otra', apellido: 'Persona', referido: '1' },
  ]);
  const c = await Client.create({ customerId: '1', name: 'Ana Páez', email: 'a@x.co', password: 'hash-secreto', cedula: '999' });
  await Device.create({ clientId: c.id, nombre: 'Sala', tipo: 'Fire TV' });
  await CuentaPadre.create({ cuentaId: 'M1', nombreUsuario: 'usuario1', contrasena: 'clave-secreta' });
  await Planificador.bulkCreate([
    { idPantalla: 'M1-1', cuentaId: 'M1', customerId: '1', nombre: 'Ana', nickname: 'ana1', pantallas: 2, duracionReal: daysFromNow(3), debe: true, montoDebe: 20000 },
    { idPantalla: 'M1-2', cuentaId: 'M1', customerId: '1', nickname: 'Libre', pantallas: 1 },
    { idPantalla: 'M1-3', cuentaId: 'M1', customerId: '11', nickname: 'otra', pantallas: 1 },
  ]);
  await Venta.bulkCreate([
    { idVM: 'V1', customerId: '1', fecha: daysFromNow(-400), precioVenta: 50000, tipoPago: 'Activacion' },
    { idVM: 'V2', customerId: ' 1 ', fecha: daysFromNow(-10), precioVenta: 30000, tipoPago: 'Renovacion' },
    { idVM: 'V3', customerId: '1', fecha: daysFromNow(-5), precioVenta: 0, tipoPago: 'Cortesia' },
    { idVM: 'V4', customerId: '11', fecha: daysFromNow(-5), precioVenta: 99000, tipoPago: 'Renovacion' },
    { idVM: 'V5', customerId: null, nombre: 'ANA', apellido: 'Paez', fecha: daysFromNow(-5), precioVenta: 1000, tipoPago: 'Renovacion' },
  ]);
  await VentaEquipo.create({ idVM: 'E1', customerId: '1', tipoFire: 'Fire TV 4K', fecha: daysFromNow(-20), precioVenta: 200000, debe: 'SI', saldoDebe: 50000 });
  await Baja.create({ idBaja: 'B1', customerId: '1', fechaBaja: daysFromNow(-100), motivo: 'Precio' });
  await OfertaRegreso.create({ idBaja: 'B1', fecha: daysFromNow(-90), descuento: 20, medio: 'WhatsApp', plan: 'Anual' });
  const [f] = await FallaCuenta.bulkCreate([
    { cuentaId: 'M1', fecha: daysFromNow(-2), tipo: 'Sin señal', clientes: JSON.stringify(['1', '11']) },
    { cuentaId: 'M1', idPantalla: 'M1-3', customerId: '11', fecha: daysFromNow(-1), tipo: 'Se congela', clientes: JSON.stringify(['11']) },
  ]);
  const falla = await FallaCuenta.findOne({ where: { tipo: f.tipo } });
  await AvisoFalla.create({ fallaId: falla.id, clave: 'c:1', etapa: 'aviso', canal: 'whatsapp' });
  await Recordatorio.create({ idPantalla: 'M1-1', nickname: 'ana1', customerId: '1', tipo: 'renovacion', canal: 'whatsapp' });
});

test('reúne lo de un cliente, sin mezclarlo con otro ni contar cortesías como pagos', async () => {
  const f = await fichaCliente('1');
  assert.deepEqual([f.servicio.estado, f.servicio.pantallas, f.servicio.pagos, f.servicio.totalPagado, f.servicio.recaudo12m], ['por_vencer', 2, 2, 80000, 30000]);
  assert.deepEqual(f.pantallas.map(p => [p.idPantalla, p.cuenta]), [['M1-1', 'usuario1']]);
  assert.deepEqual(f.pagos.map(p => p.id), ['V3', 'V2', 'V1']);
  assert.deepEqual(f.deuda, { cop: 70000, usd: 0, registros: 2 });
  assert.deepEqual(f.fallas.map(x => x.tipo), ['Sin señal']);
  assert.deepEqual(f.mensajes.map(m => m.tipo).sort(), ['falla', 'oferta', 'renovacion']);
  assert.deepEqual([f.equipos.length, f.registrados.length, f.bajas.length], [1, 1, 1]);
  assert.equal(f.referidoPor.nombre, 'Beto Ruiz');
  assert.deepEqual(f.referidos.map(r => r.customerId), ['11']);
  assert.equal(f.cliente.desde, daysFromNow(-400));
  assert.equal(f.sinId.pagos, 1); // "ANA Paez" sin ID
});

test('nunca envía contraseñas ni la cédula', async () => {
  const t = JSON.stringify(await fichaCliente('1'));
  assert.doesNotMatch(t, /clave-secreta|hash-secreto|"password"|999/);
});

test('cliente sin historial, cliente fuera de la tabla e ID inexistente', async () => {
  const f = await fichaCliente('2');
  assert.deepEqual([f.servicio.estado, f.pagos.length, f.deuda.registros], ['sin_servicio', 0, 0]);
  await Venta.create({ idVM: 'V9', customerId: '77', nombre: 'Vieja', fecha: daysFromNow(-9), precioVenta: 1000, tipoPago: 'Renovacion' });
  const v = await fichaCliente('77');
  assert.deepEqual([v.cliente.enTabla, v.cliente.nombre], [false, 'Vieja']);
  assert.equal(await fichaCliente('nadie'), null);
});
