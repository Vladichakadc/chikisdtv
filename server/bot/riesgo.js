// Quién podría dejar el servicio y por qué. No es una predicción: suma señales
// que se pueden revisar una por una, y siempre las dice.
const { datos } = require('./perfiles');
const { plano, cop, dias, recortar, ruta } = require('./texto');

const n = (k, uno, varios) => `${k} ${k === 1 ? uno : varios}`;
const entre = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
const TARDE = 5;          // días de demora que ya son costumbre
const CICLOS = 3;         // renovaciones necesarias para hablar de costumbre
const NUEVO = 90, DEUDA_VIEJA = 30, OLVIDADO = 30;
const ALTO = 4, MEDIO = 2;

function masMeses(fecha, k) {
  const [a, m, d] = fecha.split('-').map(Number), fin = new Date(a, m - 1 + k + 1, 0).getDate();
  return new Date(a, m - 1 + k, Math.min(d, fin)).toLocaleDateString('en-CA');
}
// Días de demora típicos (la mediana de sus últimas renovaciones). Con varias
// pantallas los pagos se cruzan y no se puede saber: null.
function demora(c) {
  if (c.nPantallas !== 1) return null;
  const l = c.pagos.filter(p => p.fecha), d = [];
  for (let i = 1; i < l.length; i++) {
    if (!l[i - 1].meses || l[i].tipo !== 'renovacion') continue;
    const x = entre(masMeses(l[i - 1].fecha, l[i - 1].meses), l[i].fecha);
    if (x > -20 && x < 60) d.push(x); // fuera de ahí fue otra cosa: pagó dos veces o se fue y volvió
  }
  const u = d.slice(-5).sort((a, b) => a - b);
  return u.length >= CICLOS ? u[Math.floor((u.length - 1) / 2)] : null;
}

function senales(c, hoy) {
  const s = [], pon = (puntos, dice) => s.push({ puntos, dice }), tarde = demora(c), debeHace = c.debeDesde ? entre(c.debeDesde, hoy) : null;
  if (c.vence != null && c.vence < -3) pon(3, `venció hace ${dias(-c.vence)} y no ha renovado`);
  else if (c.vence != null && c.vence <= 0) pon(1, c.vence === 0 ? 'vence hoy' : `venció hace ${dias(-c.vence)}`);
  if (tarde != null && tarde >= TARDE) pon(2, `suele pagar ${dias(tarde)} tarde`);
  if (c.debe) pon(debeHace >= DEUDA_VIEJA ? 2 : 1, debeHace >= DEUDA_VIEJA ? `debe hace ${dias(debeHace)}` : 'tiene una deuda');
  if (c.fallas90) pon(c.fallas90 > 1 ? 2 : 1, `${n(c.fallas90, 'falla', 'fallas')} en 90 días`);
  if (c.bajas.length) pon(1, 'ya se había ido antes');
  if (c.desde && entre(c.desde, hoy) <= NUEVO) pon(1, 'es cliente nuevo');
  return s.sort((a, b) => b.puntos - a.puntos);
}

async function enRiesgo() {
  const { hoy, clientes } = await datos();
  return clientes.filter(c => c.activo && !c.cortesia && !(c.vence != null && c.vence < -OLVIDADO)).map((c) => {
    const s = senales(c, hoy), puntos = s.reduce((t, x) => t + x.puntos, 0), u = c.pagos.at(-1);
    return { c, s, puntos, nivel: puntos >= ALTO ? 'alto' : puntos >= MEDIO ? 'medio' : null, alMes: u?.meses ? u.monto / u.meses : 0 };
  }).filter(x => x.nivel).sort((a, b) => b.puntos - a.puntos || b.alMes - a.alMes || a.c.nombre.localeCompare(b.c.nombre));
}

async function riesgo(texto) {
  const todos = await enRiesgo(), altos = todos.filter(x => x.nivel === 'alto'), soloAltos = /\b(alto|urgente|mas riesgo)\b/.test(plano(texto)), l = soloAltos ? altos : todos;
  const nota = 'Es una lista por reglas, no una predicción. Mira si venció, paga tarde, debe, tuvo fallas, ya se había ido o es nuevo. No cuenta cortesías ni a quien venció hace más de 30 días.';
  const enlaces = [{ texto: 'Abrir Planificador', a: '/admin/planificador' }];
  if (!l.length) return { texto: `No veo clientes en riesgo ${soloAltos ? 'alto ' : ''}de irse.`, nota, enlaces };
  const plata = Math.round(l.reduce((s, x) => s + x.alMes, 0));
  const medios = l.length - altos.length, reparto = soloAltos || !medios ? ', en riesgo alto' : !altos.length ? ', en riesgo medio' : `: ${altos.length} en riesgo alto y ${medios} en riesgo medio`;
  return {
    texto: `${n(l.length, 'cliente podría irse', 'clientes podrían irse')}${reparto}.${plata ? ` Entre todos dejan cerca de ${cop(plata)} al mes.` : ''} Yo hablaría primero con ${l[0].c.nombre}.`,
    ...recortar(l.map(x => ({ titulo: x.c.nombre, detalle: `${x.nivel === 'alto' ? 'Alto' : 'Medio'}: ${x.s.map(y => y.dice).join(', ')}`, a: x.c.id ? ruta(x.c.id) : undefined }))),
    nota, enlaces, sugerencias: [`Redacta el mensaje para ${l[0].c.nombre}${l[0].c.id ? ` ${l[0].c.id}` : ''}`, '¿Por qué se van los clientes?'],
  };
}

module.exports = { demora, enRiesgo, riesgo, senales };
