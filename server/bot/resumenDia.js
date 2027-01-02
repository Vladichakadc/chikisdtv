// Lo más importante de hoy, sin que lo pregunten: lo que hay que atender y lo
// que se salió de lo normal en los últimos 7 días. Solo lee; máximo cinco.
const { Baja, CuentaPadre, FallaCuenta, Venta } = require('../models');
const { indicadoresOperacion } = require('../services/dashboardOperacion');
const { planFinanciero } = require('../services/planFinanciero');
const { tareasDiarias } = require('../services/tareasDiarias');
const { MUCHOS, fallidosDelDia } = require('../services/ingresosSesion');
const { enCache } = require('../utils/cacheDashboard');
const { daysFromNow, todayStr } = require('../utils/dateUtils');
const { esPago } = require('../utils/ingresos');
const { categoriaMotivo } = require('../utils/motivosBaja');
const { calcDias } = require('../utils/planificadorAlerta');
const { enRiesgo } = require('./riesgo');
const { cop, deuda } = require('./texto');

const n = (k, uno, varios) => `${k} ${k === 1 ? uno : varios}`;
const MAX_PUNTOS = 5, SEMANAS = 12, MINIMO_SEMANAS = 8;

// Suma de los últimos 7 días y de cada una de las 12 semanas anteriores
function porSemana(filas) {
  const s = Array(SEMANAS + 1).fill(0), hoy = todayStr(), primera = filas.map(f => f.fecha).sort()[0];
  for (const { fecha, valor } of filas) {
    if (!fecha || fecha > hoy) continue;
    const i = Math.floor((Date.parse(hoy) - Date.parse(fecha)) / 86400000 / 7);
    if (i <= SEMANAS) s[i] += valor;
  }
  const hay = primera ? Math.min(SEMANAS, Math.floor((Date.parse(hoy) - Date.parse(primera)) / 86400000 / 7)) : 0;
  return { ahora: s[0], antes: s.slice(1, hay + 1) };
}
// Se sale de lo normal si se aleja más de dos desviaciones de su promedio
function rareza({ ahora, antes }) {
  if (antes.length < MINIMO_SEMANAS) return null;
  const media = antes.reduce((a, b) => a + b, 0) / antes.length, d = Math.sqrt(antes.reduce((a, b) => a + (b - media) ** 2, 0) / antes.length);
  return { ahora, media, alto: ahora > media + 2 * d, bajo: ahora < media - 2 * d };
}
const normal = (m) => (m < 0.5 ? 'casi ninguna' : `cerca de ${Math.round(m)}`);

async function rarezas() {
  const [bajas, fallas, ventas] = await Promise.all([
    Baja.findAll({ attributes: ['fechaBaja', 'motivo'], raw: true }), FallaCuenta.findAll({ attributes: ['cuentaId', 'fecha'], raw: true }),
    Venta.findAll({ attributes: ['fecha', 'precioVenta', 'tipoPago'], raw: true }),
  ]);
  const dia = (v) => String(v || '').slice(0, 10), l = [];
  const b = rareza(porSemana(bajas.filter(x => categoriaMotivo(x.motivo).clave !== 'cambio_cuenta' && x.fechaBaja).map(x => ({ fecha: dia(x.fechaBaja), valor: 1 }))));
  // Varios reportes de una cuenta el mismo día son una sola falla
  const f = rareza(porSemana([...new Set(fallas.map(x => `${x.cuentaId}|${dia(x.fecha)}`))].map(x => ({ fecha: x.split('|')[1], valor: 1 }))));
  const v = rareza(porSemana(ventas.filter(x => esPago(x) && Number(x.precioVenta) > 0 && x.fecha).map(x => ({ fecha: dia(x.fecha), valor: Number(x.precioVenta) }))));
  if (b?.alto && b.ahora >= 3 && b.ahora >= b.media + 2) l.push({ clave: 'bajas', peso: 85, titulo: 'Más bajas de lo normal', detalle: `${b.ahora} en 7 días; lo normal es ${normal(b.media)}`, pregunta: '¿Por qué se van los clientes?' });
  if (f?.alto && f.ahora >= 3 && f.ahora >= f.media + 2) l.push({ clave: 'fallas_raras', peso: 88, titulo: 'Más fallas de lo normal', detalle: `${f.ahora} en 7 días; lo normal es ${normal(f.media)}`, pregunta: '¿Qué cuenta falla más?' });
  if (v?.bajo && v.media > 0) l.push({ clave: 'ventas_bajas', peso: 80, titulo: 'Entró menos de lo normal', detalle: `${cop(Math.round(v.ahora))} por licencias en 7 días; lo normal es ${cop(Math.round(v.media))}`, pregunta: '¿Qué cambió frente al mes anterior?' });
  if (v?.alto && v.media > 0) l.push({ clave: 'ventas_altas', peso: 20, buena: true, titulo: 'Entró más de lo normal', detalle: `${cop(Math.round(v.ahora))} por licencias en 7 días; lo normal es ${cop(Math.round(v.media))}`, pregunta: '¿Quién me pagó esta semana?' });
  return l;
}

async function leer() {
  const [o, t, p, riesgo, fallas, padres, raras, intentos] = await Promise.all([
    enCache('operacion', indicadoresOperacion), enCache('tareas', tareasDiarias), enCache('plan-financiero', () => planFinanciero()), enRiesgo(),
    FallaCuenta.count({ where: { solucionada: null } }), CuentaPadre.findAll({ attributes: ['fechaFin'], raw: true }), rarezas(), fallidosDelDia(),
  ]);
  const l = [...raras], poner = (clave, peso, titulo, detalle, pregunta) => l.push({ clave, peso, titulo, detalle, pregunta });
  const d = padres.map(c => calcDias(c.fechaFin)).filter(x => x != null), vencidas = d.filter(x => x < 0).length, pronto = d.filter(x => x >= 0 && x <= 3).length;
  if (vencidas + pronto) poner('padres', 100, 'Recargar cuentas padre', [vencidas && n(vencidas, 'vencida', 'vencidas'), pronto && `${pronto} ${pronto === 1 ? 'vence' : 'vencen'} en 3 días`].filter(Boolean).join(' y '), '¿Qué cuentas padre vencen?');
  if (intentos >= MUCHOS) poner('ingresos', 95, 'Revisar intentos de entrar', `${intentos} fallidos en 24 horas`, '¿Hubo intentos fallidos de entrar?');
  if (fallas) poner('fallas', 90, 'Resolver fallas', n(fallas, 'abierta', 'abiertas'), '¿Qué fallas hay abiertas?');
  const x = t.totales, r = x.llamar + x.recordar;
  if (r) poner('renovar', 75, 'Cobrar renovaciones', `${n(r, 'cliente', 'clientes')}${x.renovacion ? `, ${cop(x.renovacion)} en juego` : ''}`, '¿Qué tengo que hacer hoy?');
  const altos = riesgo.filter(y => y.nivel === 'alto').length;
  if (altos) poner('riesgo', 70, 'Clientes que podrían irse', `${altos} en riesgo alto`, '¿Qué clientes podrían irse?');
  if (o.deuda.clientes) poner('deudas', 60, 'Cobrar deudas', `${n(o.deuda.clientes, 'cliente', 'clientes')}${deuda(o.deuda.cop, o.deuda.usd) ? `, ${deuda(o.deuda.cop, o.deuda.usd)}` : ''}`, '¿Quién me debe?');
  if (p.caja.primeraEnRojo && p.caja.primeraEnRojo <= daysFromNow(30)) poner('caja', 65, 'Cuidar la caja', `la semana del ${p.caja.primeraEnRojo} quedaría en rojo`, '¿Cómo está la caja?');
  return l.sort((a, b) => b.peso - a.peso).slice(0, MAX_PUNTOS).map(({ peso, ...y }) => y);
}
const puntosDeHoy = () => enCache('asistente-resumen', leer);

async function resumenDia() {
  const l = await puntosDeHoy(), malas = l.filter(x => !x.buena);
  return {
    texto: !l.length ? 'Todo tranquilo: no veo nada urgente ni fuera de lo normal.' : malas.length ? `Hoy hay ${n(malas.length, 'cosa', 'cosas')} por mirar. Yo empezaría por ${malas[0].titulo.toLowerCase()}: ${malas[0].detalle}.` : `Nada urgente, y una buena: ${l[0].titulo.toLowerCase()}, ${l[0].detalle}.`,
    filas: l.map(x => ({ titulo: x.titulo, detalle: x.detalle })), sugerencias: l.slice(0, 4).map(x => x.pregunta), enlaces: [{ texto: 'Abrir Dashboard', a: '/admin' }],
  };
}

module.exports = { porSemana, puntosDeHoy, rareza, resumenDia };
