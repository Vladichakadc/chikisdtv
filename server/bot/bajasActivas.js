// "¿Hay nicknames de Bajas que estén en el Planificador?": cruza los dos módulos
// y separa los que volvieron (hay un pago después de la baja) de los que hay que
// revisar (siguen con pantalla y no hay ninguno). Solo lee.
const { Baja, Venta } = require('../models');
const { filasPlanificador } = require('../services/filasPlanificador');
const { nombreCompleto } = require('../services/fallasCuenta');
const { esPago } = require('../utils/ingresos');
const { categoriaMotivo } = require('../utils/motivosBaja');
const { varianteDe } = require('../utils/planificadorAlerta');
const { plano, recortar, ruta } = require('./texto');

const dia = (v) => String(v || '').slice(0, 10);
const verDia = (v) => (dia(v) ? dia(v).split('-').reverse().join('-') : 'sin fecha');
const id = (v) => String(v ?? '').trim();

// `bajas`, `pantallas` y `ventas` como salen de la base. Una fila por nickname:
// cuenta su última baja, aunque se haya ido varias veces.
function cruzar(bajas, pantallas, ventas) {
  const ultima = new Map();
  for (const b of bajas) {
    const k = plano(b.nickname);
    if (k && (!ultima.has(k) || dia(b.fechaBaja) > dia(ultima.get(k).fechaBaja))) ultima.set(k, b);
  }
  const enPantalla = new Map();
  for (const p of pantallas) {
    const k = plano(p.nickname);
    if (varianteDe(p) !== 'libre' && ultima.has(k)) enPantalla.set(k, [...(enPantalla.get(k) || []), p]);
  }
  return [...enPantalla].map(([k, l]) => {
    const baja = ultima.get(k), p = l[0], fecha = dia(baja.fechaBaja);
    // El mismo día no cuenta: puede ser el pago que se anotó antes de la baja
    const regreso = fecha ? ventas.filter(v => plano(v.nickname) === k && esPago(v) && Number(v.precioVenta) > 0 && dia(v.fecha) > fecha).map(v => dia(v.fecha)).sort()[0] || null : null;
    return {
      nickname: p.nickname, pantallas: l.map(x => x.idPantalla), vence: dia(p.duracionReal) || null, fechaBaja: fecha || null, regreso, customerId: id(p.customerId) || null,
      nombre: nombreCompleto(p) || null, movimiento: categoriaMotivo(baja.motivo).clave === 'cambio_cuenta',
      otroId: id(baja.customerId) && id(p.customerId) && id(baja.customerId) !== id(p.customerId) ? id(baja.customerId) : null,
    };
  }).sort((a, b) => Boolean(a.regreso) - Boolean(b.regreso) || String(b.fechaBaja).localeCompare(String(a.fechaBaja)));
}

async function bajasActivas() {
  const [bajas, pantallas, ventas] = await Promise.all([
    Baja.findAll({ attributes: ['customerId', 'nickname', 'fechaBaja', 'motivo'], raw: true }),
    filasPlanificador(['idPantalla', 'customerId', 'nombre', 'apellido', 'nickname', 'duracionReal', 'cortesia', 'alertaReal']),
    Venta.findAll({ attributes: ['nickname', 'fecha', 'tipoPago', 'precioVenta'], raw: true }),
  ]);
  const l = cruzar(bajas, pantallas, ventas), enlaces = [{ texto: 'Abrir Bajas', a: '/admin/bajas' }, { texto: 'Abrir Planificador', a: '/admin/planificador' }];
  if (!l.length) return { texto: 'Ningún nickname de Bajas está hoy en una pantalla del Planificador.', enlaces };
  const volvieron = l.filter(x => x.regreso), dudas = l.filter(x => !x.regreso), otros = l.filter(x => x.otroId);
  const partes = [`${l.length === 1 ? 'Hay 1 nickname' : `Hay ${l.length} nicknames`} de Bajas en el Planificador.`];
  if (volvieron.length) partes.push(`${volvieron.length === 1 ? '1 volvió: pagó' : `${volvieron.length} volvieron: pagaron`} después de la baja.`);
  if (dudas.length) partes.push(`${dudas.length === 1 ? 'Revisa 1: sigue' : `Revisa ${dudas.length}: siguen`} con pantalla y no hay pagos después de la baja.`);
  return {
    texto: partes.join(' '),
    ...recortar(l.map(x => ({
      titulo: x.nickname,
      detalle: `${x.pantallas.join(', ')}${x.vence ? `, vence ${verDia(x.vence)}` : ''} · baja ${verDia(x.fechaBaja)} · ${x.regreso ? `volvió, pagó el ${verDia(x.regreso)}` : x.movimiento ? 'la baja fue un cambio de cuenta' : 'revisar, sin pagos después de la baja'}${x.otroId ? ` · la baja está con otro ID: ${x.otroId}` : ''}`,
      a: ruta(x.customerId) || undefined,
    }))),
    nota: otros.length ? 'Donde el ID no coincide, la baja quedó en la ficha de otra persona o el nickname lo usa ahora otro cliente.' : undefined,
    enlaces, sugerencias: ['¿Cuántos de los que se fueron volvieron?', '¿A quién puedo recuperar?'],
  };
}

const BAJA = /\b(bajas?|cancelad[oa]s|retirad[oa]s)\b/, SIGUE = /\bplanificador\b|\b(siguen?|estan?|aparecen?|quedaron) (todavia |aun )?(activ[oa]s?|con pantallas?)\b/;
// "¿cómo doy de baja en el Planificador?" pide los pasos, no este cruce
const pideBajasActivas = (t) => BAJA.test(t) && SIGUE.test(t) && !/^(y )?como\b|\b(doy|dar|damos|quien|cambios?|registr\w*)\b/.test(t);

module.exports = { bajasActivas, cruzar, pideBajasActivas };
