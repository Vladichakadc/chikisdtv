// TRM del día: la que rige, la de otro día y el respaldo sin conexión (BD temporal).
const { test, before, beforeEach, after } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chikis-trm-'));
process.env.DATABASE_PATH = path.join(dir, 'test.sqlite');

const sequelize = require('../config/database');
const { CostoPantalla } = require('../models');
const { trmDelDia, olvidar } = require('../services/trm');

const HOY = '2027-01-01';
const FILAS = [['3500', '2027-01-02', '2027-01-04'], ['3466.66', '2026-12-31', '2027-01-01'], ['3419.64', '2026-12-30', '2026-12-30']];
// Responde como datos.gov.co: la más reciente que ya empezó a regir en la fecha pedida
const fuente = (filas = FILAS) => {
  const f = async (url) => {
    f.veces += 1;
    const hasta = new URL(url).searchParams.get('$where').match(/'(.{10})/)[1];
    return { ok: true, json: async () => filas.filter(x => x[1] <= hasta).slice(0, 1).map(([valor, d, h]) => ({ valor, vigenciadesde: `${d}T00:00:00.000`, vigenciahasta: `${h}T00:00:00.000` })) };
  };
  f.veces = 0;
  return f;
};
const caida = async () => { throw new Error('sin internet'); };

before(async () => {
  await sequelize.sync({ force: true });
  await CostoPantalla.bulkCreate([{ idRec: 'C1', fecha: '2026-10-01', anio: '2026', mes: 'Octubre', trm: 3600 }, { idRec: 'C2', fecha: '2026-12-20', anio: '2026', mes: 'Diciembre', trm: 3390 }]);
});
beforeEach(olvidar);
after(async () => { await sequelize.close(); fs.rmSync(dir, { recursive: true, force: true }); });

test('trae la que rige hoy, no la de mañana que ya está publicada', async () => {
  const r = await trmDelDia(undefined, { pedir: fuente(), hoy: HOY });
  assert.deepStrictEqual([r.trm, r.oficial, r.desde, r.hasta, r.fecha], [3466.66, true, '2026-12-31', '2027-01-01', HOY]);
});
test('un pago de otro día usa la de ese día; una fecha futura o dañada, la de hoy', async () => {
  const pedir = fuente();
  assert.equal((await trmDelDia('2026-12-30', { pedir, hoy: HOY })).trm, 3419.64);
  for (const f of ['2027-03-01', "2026-02-31", "x' OR 1=1", '', null]) assert.equal((await trmDelDia(f, { pedir, hoy: HOY })).fecha, HOY);
});
test('no vuelve a preguntar por el mismo día, salvo que la fuente vaya atrasada', async () => {
  const pedir = fuente();
  await trmDelDia(HOY, { pedir, hoy: HOY }); await trmDelDia(HOY, { pedir, hoy: HOY });
  assert.equal(pedir.veces, 1);
  assert.equal((await trmDelDia('2027-01-05', { pedir, hoy: '2027-01-05' })).hasta, '2027-01-04');
});
test('sin conexión da el dólar de la última recarga y avisa que no es la oficial', async () => {
  const r = await trmDelDia(HOY, { pedir: caida, hoy: HOY });
  assert.deepStrictEqual([r.trm, r.oficial, r.desde], [3390, false, '2026-12-20']);
  assert.equal((await trmDelDia('2026-11-01', { pedir: caida, hoy: HOY })).trm, 3600);
  // Al volver la conexión se usa la oficial: el respaldo no se guarda
  assert.equal((await trmDelDia(HOY, { pedir: fuente(), hoy: HOY })).trm, 3466.66);
});
