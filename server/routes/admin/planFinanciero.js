// Gastos y metas: gastos fijos, meta del mes y saldo de caja.
const express = require('express');
const router = express.Router();
const { GastoFijo, MetaMes, Setting } = require('../../models');
const asyncHandler = require('../../middleware/asyncHandler');
const { enCache } = require('../../utils/cacheDashboard');
const { todayStr } = require('../../utils/dateUtils');
const { CATEGORIAS, FRECUENCIAS, CLAVE_CAJA, planFinanciero, proximoMes, masMeses } = require('../../services/planFinanciero');

const esMes = (v) => /^\d{4}-(0[1-9]|1[0-2])$/.test(String(v));
const mesActual = () => todayStr().slice(0, 7);

// Deja solo los campos del gasto, ya convertidos. Devuelve { error } o { datos }.
function leerGasto(body) {
  const datos = {
    nombre: String(body.nombre ?? '').trim(),
    categoria: String(body.categoria ?? '').trim(),
    monto: Number(body.monto),
    cadaMeses: Number(body.cadaMeses ?? 1),
    dia: Number(body.dia),
    desde: String(body.desde ?? ''),
    hasta: body.hasta ? String(body.hasta) : null,
  };
  if (!datos.nombre || datos.nombre.length > 80) return { error: 'Escribe el nombre del gasto (máximo 80 letras)' };
  if (!CATEGORIAS.includes(datos.categoria)) return { error: 'Elige la categoría del gasto' };
  if (!Number.isFinite(datos.monto) || datos.monto <= 0) return { error: 'El valor debe ser mayor que 0' };
  if (!FRECUENCIAS.includes(datos.cadaMeses)) return { error: 'Elige cada cuánto se paga' };
  if (!Number.isInteger(datos.dia) || datos.dia < 1 || datos.dia > 31) return { error: 'El día de pago debe estar entre 1 y 31' };
  if (!esMes(datos.desde)) return { error: 'Elige desde qué mes se paga' };
  if (!datos.cadaMeses) datos.hasta = null;
  if (datos.hasta && !esMes(datos.hasta)) return { error: 'El último mes no es válido' };
  if (datos.hasta && datos.hasta < datos.desde) return { error: 'El último mes no puede ser anterior al primero' };
  return { datos };
}

router.get('/plan-financiero', asyncHandler(async (_req, res) => {
  res.json(await enCache('plan-financiero', () => planFinanciero()));
}));

router.post('/gastos-fijos', asyncHandler(async (req, res) => {
  const { error, datos } = leerGasto(req.body);
  if (error) return res.status(400).json({ error });
  res.status(201).json(await GastoFijo.create(datos));
}));

// Si cambia el valor o la frecuencia de un gasto que ya se venía pagando, el
// cambio aplica desde este mes: el gasto anterior se cierra y sigue uno nuevo.
// Con `corregir` se cambian también los meses pasados (el valor estaba mal).
router.put('/gastos-fijos/:id', asyncHandler(async (req, res) => {
  const gasto = await GastoFijo.findByPk(req.params.id);
  if (!gasto) return res.status(404).json({ error: 'Gasto no encontrado' });
  const { error, datos } = leerGasto(req.body);
  if (error) return res.status(400).json({ error });

  const mes = mesActual();
  const cambiaValor = datos.monto !== gasto.monto || datos.cadaMeses !== gasto.cadaMeses;
  const conHistoria = gasto.cadaMeses && gasto.desde < mes && (!gasto.hasta || gasto.hasta >= mes);
  if (!cambiaValor || !conHistoria || req.body.corregir === true) return res.json(await gasto.update(datos));

  // Con la misma frecuencia se respeta el ciclo: un anual sigue en su mes
  const desde = datos.cadaMeses === gasto.cadaMeses ? proximoMes(gasto, mes) : mes;
  if (datos.hasta && datos.hasta < desde) return res.status(400).json({ error: 'Con ese último mes ya no queda ningún pago con el valor nuevo' });
  const nuevo = await GastoFijo.sequelize.transaction(async (transaction) => {
    await gasto.update({ hasta: masMeses(desde, -1) }, { transaction });
    return GastoFijo.create({ ...datos, desde }, { transaction });
  });
  res.json(nuevo);
}));

router.delete('/gastos-fijos/:id', asyncHandler(async (req, res) => {
  const gasto = await GastoFijo.findByPk(req.params.id);
  if (!gasto) return res.status(404).json({ error: 'Gasto no encontrado' });
  await gasto.destroy();
  res.json({ message: 'Gasto eliminado' });
}));

router.put('/metas/:mes', asyncHandler(async (req, res) => {
  const { mes } = req.params;
  if (!esMes(mes) || mes < mesActual()) return res.status(400).json({ error: 'Solo se puede poner la meta del mes en curso o de uno que viene' });
  const leer = (v) => (v === '' || v == null ? null : Number(v));
  const ingresos = leer(req.body.ingresos), cuentas = Object.fromEntries(['activaciones', 'renovaciones', 'recuperados'].map(k => [k, leer(req.body[k])]));
  if (ingresos != null && !(Number.isFinite(ingresos) && ingresos > 0)) return res.status(400).json({ error: 'La meta de ingresos debe ser mayor que 0' });
  const nombres = { activaciones: 'clientes nuevos', renovaciones: 'renovaciones', recuperados: 'clientes recuperados' };
  for (const [k, v] of Object.entries(cuentas)) if (v != null && !(Number.isInteger(v) && v > 0)) return res.status(400).json({ error: `La meta de ${nombres[k]} debe ser un número entero mayor que 0` });
  if (ingresos == null && Object.values(cuentas).every(v => v == null)) await MetaMes.destroy({ where: { mes } });
  else await MetaMes.upsert({ mes, ingresos, ...cuentas });
  res.json({ mes, ingresos, ...cuentas });
}));

// Dinero disponible hoy; vacío lo borra
router.put('/caja-saldo', asyncHandler(async (req, res) => {
  const vacio = req.body.monto === '' || req.body.monto == null;
  const monto = Number(req.body.monto);
  if (!vacio && !(Number.isFinite(monto) && monto >= 0)) return res.status(400).json({ error: 'El saldo debe ser un número mayor o igual a 0' });
  if (vacio) await Setting.destroy({ where: { key: CLAVE_CAJA } });
  else await Setting.upsert({ key: CLAVE_CAJA, value: JSON.stringify({ monto, fecha: todayStr() }) });
  res.json({ ok: true });
}));

module.exports = router;
