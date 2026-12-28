// Datos que vienen dentro de la pregunta: días, mes, código de error, tipo de
// falla y nombre del cliente.
const { INTENCIONES } = require('./intenciones');
const { TIPOS_FALLA } = require('../utils/catalogoFallas');
const { DIAS_ALERTA } = require('../utils/planificadorAlerta');
const { MESES, plano, palabras, raiz } = require('./texto');

const MAX_DIAS = 60;

function diasDe(texto) {
  const t = plano(texto);
  const n = t.match(/\b(\d{1,3}) dias?\b/);
  if (n) return Math.min(MAX_DIAS, Number(n[1]));
  if (/\bpasado manana\b/.test(t)) return 2;
  if (/\bmanana\b/.test(t)) return 1;
  if (/\bhoy\b/.test(t)) return 0;
  if (/\bsemana\b/.test(t)) return 7;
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
  ...Object.values(INTENCIONES).flat().flatMap(palabras), ...TIPOS_FALLA.flatMap(palabras), ...MESES, ...MENUDAS,
  ...'con por para su sus le les me mi tu si ya este esta estos ese esa es son fue ha he hay al que cual cuales quien quienes cuando cuanto cuantos donde como dame dime ver veo mira muestra muestrame busca buscame buscar encuentra consulta quiero necesito saber favor señor senor senora don doña dona cliente clienta clientes nickname id codigo numero registra registrar registrale reporta reportar anota anotar crea abre falla fallas problema tiene presenta reporto cuenta cuentas pantalla pantallas llame llamar escribi contacte contactar contactado contactada hable cobre marca marcar como hecho hecha lista listo hoy ayer manana debe pago vence plan telefono movil celular'.split(' ').flatMap(palabras),
]);
// Un número suelto puede ser un ID; "5 días" y "2026" no lo son
const nombreDe = (texto) => palabras(plano(texto).replace(/\b\d{1,3} dias?\b|\b20\d\d\b/g, ' ')).filter(w => /^\d+$/.test(w) || !COMUNES.has(w));

module.exports = { diasDe, mesDe, mesesDe, aniosDe, mencionaMes, nombreMes, tipoFallaDe, nombreDe, palabras };
