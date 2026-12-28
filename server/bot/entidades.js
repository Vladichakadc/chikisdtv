// Datos que vienen dentro de la pregunta: días, mes, código de error, tipo de
// falla y nombre del cliente.
const { INTENCIONES } = require('./intenciones');
const { TIPOS_FALLA } = require('../utils/catalogoFallas');
const { DIAS_ALERTA } = require('../utils/planificadorAlerta');
const { MESES, plano, palabras, raiz } = require('./texto');

const MAX_DIAS = 60;
const DIAS_SEMANA = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];

function diasDe(texto) {
  const t = plano(texto);
  const n = t.match(/\b(\d{1,3}) dias?\b/);
  if (n) return Math.min(MAX_DIAS, Number(n[1]));
  if (/\bpasado manana\b/.test(t)) return 2;
  if (/\bmanana\b/.test(t)) return 1;
  if (/\bhoy\b/.test(t)) return 0;
  if (/\bsemana\b/.test(t)) return 7;
  // "el viernes": hasta el próximo que llegue
  const d = DIAS_SEMANA.findIndex(s => new RegExp(`\\b${s}\\b`).test(t));
  if (d >= 0) return (d - new Date().getDay() + 7) % 7;
  if (/\bquincena\b/.test(t)) return 15;
  if (/\bmes\b/.test(t)) return 30;
  return DIAS_ALERTA;
}

// Un mes que aún no llega este año se entiende como el del año pasado
function mesDe(texto, hoy = new Date()) {
  const t = plano(texto);
  let anio = hoy.getFullYear(), mes = hoy.getMonth() + 1;
  const i = MESES.findIndex(m => new RegExp(`\\b${m}\\b`).test(t));
  const dicho = t.match(/\b(20\d\d)\b/);
  if (i >= 0) {
    if (i + 1 > mes) anio -= 1;
    mes = i + 1;
    if (dicho) anio = Number(dicho[1]);
  } else if (/\bmes (pasado|anterior)\b/.test(t)) {
    mes -= 1;
    if (!mes) { mes = 12; anio -= 1; }
  }
  return { anio: String(anio), mes: String(mes), nombre: `${MESES[mes - 1]} de ${anio}` };
}

// De qué fechas habla: unos días, uno o varios meses, un año o todo. Sin decirlo,
// el mes en curso con `dicho: false` para que cada consulta use el suyo.
function periodoDe(texto, hoy = new Date()) {
  const t = plano(texto), dia = (n) => { const d = new Date(hoy); d.setDate(d.getDate() + n); return d.toLocaleDateString('en-CA'); };
  const masMes = (n) => { const d = new Date(hoy.getFullYear(), hoy.getMonth() + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
  const rango = (desde, hasta, nombre) => ({ dicho: true, tipo: 'dias', desde, hasta, nombre });
  if (/\banteayer\b|\bantes de ayer\b/.test(t)) return rango(dia(-2), dia(-2), 'anteayer');
  if (/\bayer\b/.test(t)) return rango(dia(-1), dia(-1), 'ayer');
  if (/\bhoy\b/.test(t)) return rango(dia(0), dia(0), 'hoy');
  const lunes = -((hoy.getDay() + 6) % 7);
  if (/\bsemana (pasada|anterior)\b/.test(t)) return rango(dia(lunes - 7), dia(lunes - 1), 'la semana pasada');
  if (/\bsemana\b/.test(t)) return rango(dia(lunes), dia(0), 'esta semana');
  const n = t.match(/\bultimos (\d{1,3}|dos|tres|seis) (dias|meses)\b/);
  if (n) {
    const k = { dos: 2, tres: 3, seis: 6 }[n[1]] || Math.max(1, Number(n[1]));
    if (n[2] === 'dias') return rango(dia(1 - k), dia(0), `los últimos ${k} días`);
    // Meses cerrados: el que va en curso está incompleto
    return { dicho: true, tipo: 'meses', desde: masMes(-k), hasta: masMes(-1), nombre: `los últimos ${k} meses cerrados` };
  }
  const anio = hoy.getFullYear(), escrito = aniosDe(texto)[0], conMes = MESES.some(m => new RegExp(`\\b${m}\\b`).test(t));
  if (!conMes && !/\bmes\b/.test(t)) {
    const a = escrito || (/\bano (pasado|anterior)\b/.test(t) ? anio - 1 : /\b(este|en el|del) ano\b/.test(t) ? anio : null);
    if (a) return { dicho: true, tipo: 'anio', desde: `${a}-01`, hasta: `${a}-12`, nombre: String(a) };
    if (/\b(en total|historico|historia|de siempre|desde siempre|desde el inicio)\b/.test(t)) return { dicho: true, tipo: 'todo', desde: '0000-01', hasta: '9999-12', nombre: 'todo el historial' };
  }
  const m = mesDe(texto, hoy), ym = `${m.anio}-${m.mes.padStart(2, '0')}`;
  return { dicho: conMes || /\bmes\b/.test(t), tipo: 'mes', desde: ym, hasta: ym, nombre: m.nombre, enCurso: ym === masMes(0) };
}
// ¿La fecha (AAAA-MM-DD) o el mes (AAAA-MM) cae en el período?
const enPeriodo = (p, fecha) => { const f = String(fecha || '').slice(0, p.desde.length); return !!f && f >= p.desde && f <= p.hasta; };

const nombreMes = (ym) => `${MESES[Number(ym.slice(5, 7)) - 1]} de ${ym.slice(0, 4)}`;
const aniosDe = (texto) => [...new Set(plano(texto).match(/\b20\d\d\b/g) || [])];
const mencionaMes = (texto) => /\bmes(es)?\b/.test(plano(texto)) || palabras(texto).some(w => MESES.includes(w));
// Todos los meses que nombra, cada uno con el año que lo sigue ("marzo de 2025")
function mesesDe(texto, hoy = new Date()) {
  const re = new RegExp(`\\b(${MESES.join('|')})\\b(?: (?:de |del )?(20\\d\\d))?`, 'g');
  return [...plano(texto).matchAll(re)].map(([, nombre, anio]) => {
    const mes = MESES.indexOf(nombre) + 1;
    return { anio: anio || String(hoy.getFullYear() - (mes > hoy.getMonth() + 1 ? 1 : 0)), mes: String(mes) };
  });
}

const CODIGOS = new Map(TIPOS_FALLA.map(t => [t.match(/^FlujoTV: error (\d{3})$/)?.[1], t]).filter(([c]) => c));
const MENUDAS = new Set(['se', 'o', 'la', 'el', 'en', 'de', 'y', 'no', 'a', 'al', 'un', 'lo', 'los', 'las', 'del']);
const TIPOS = TIPOS_FALLA.filter(t => t !== 'Otra').map(tipo => ({ tipo, raices: palabras(tipo).filter(w => !MENUDAS.has(w)).map(raiz) }));

// Devuelve el tipo solo si casi todas sus palabras están en el mensaje
function tipoFallaDe(texto) {
  const t = plano(texto);
  if (/\btime ?out\b/.test(t)) return 'FlujoTV: Time Out';
  const codigo = t.match(/\berror\D{0,12}(\d{3})\b/)?.[1];
  if (codigo) return CODIGOS.get(codigo) || null;
  const suyas = new Set(palabras(t).map(raiz));
  let mejor = null;
  for (const { tipo, raices } of TIPOS) {
    const n = raices.filter(r => suyas.has(r)).length, parte = n / raices.length;
    if (parte >= 0.75 && (!mejor || n > mejor.n || (n === mejor.n && parte > mejor.parte))) mejor = { tipo, n, parte };
  }
  return mejor?.tipo || null;
}

// Lo que sobra al quitar las palabras del oficio es el nombre del cliente
const COMUNES = new Set([
  ...Object.values(INTENCIONES).flat().flatMap(palabras), ...TIPOS_FALLA.flatMap(palabras), ...MESES, ...DIAS_SEMANA, ...MENUDAS,
  ...'con por para su sus le les me mi tu si ya este esta estos ese esa es son fue ha he hay al que cual cuales quien quienes cuando cuanto cuantos donde como dame dime ver veo mira muestra muestrame busca buscame buscar encuentra consulta quiero necesito saber favor señor senor senora don doña dona cliente clienta clientes nickname id codigo numero registra registrar registrale reporta reportar anota anotar crea abre falla fallas problema tiene presenta reporto cuenta cuentas pantalla pantallas llame llamar escribi contacte contactar contactado contactada hable cobre marca marcar como hecho hecha lista listo hoy ayer manana debe pago vence plan telefono movil celular whatsapp nombre ultimo ultima vez cuanta cuantas dias quedan le lo ella deuda saldo garantia equipo equipos lleva desde hace tiempo nosotros conmigo total pagado renovo vencio vencen deben sobre dato algo ahora tambien entonces decir contarme cuentame'.split(' ').flatMap(palabras),
]);
// Un número suelto puede ser un ID; "5 días" y "2026" no lo son
const nombreDe = (texto) => palabras(plano(texto).replace(/\b\d{1,3} dias?\b|\b20\d\d\b/g, ' ')).filter(w => /^\d+$/.test(w) || !COMUNES.has(w));

module.exports = { diasDe, mesDe, periodoDe, enPeriodo, mesesDe, aniosDe, mencionaMes, nombreMes, tipoFallaDe, nombreDe, palabras };
