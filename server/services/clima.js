// El clima de ahora, gratis y sin clave: MET Norway (api.met.no), datos CC BY
// 4.0 que sí permiten uso comercial. Piden identificarse, guardar la respuesta
// hasta que venza y citar la fuente. Solo sale el lugar, nunca datos del CRM.
const { plano } = require('../bot/texto');

const FUENTE = 'MET Norway';
const AGENTE = 'ChikidsTV/1.0 https://chikidstv.up.railway.app';
const ESPERA_MS = 5000, MINIMO_MS = 30 * 60 * 1000, TRAS_FALLO_MS = 5 * 60 * 1000;
// Máximo 4 decimales: con más, el servicio rechaza la consulta
const LUGARES = {
  Bogotá: [4.711, -74.0721], Medellín: [6.2442, -75.5812], Cali: [3.4516, -76.532], Barranquilla: [10.9685, -74.7813], Cartagena: [10.391, -75.4794],
  Bucaramanga: [7.1193, -73.1227], Cúcuta: [7.8939, -72.5078], Pereira: [4.8133, -75.6961], Manizales: [5.0689, -75.5174], Armenia: [4.5339, -75.6811],
  Ibagué: [4.4389, -75.2322], Neiva: [2.9273, -75.2819], Pasto: [1.2136, -77.2811], Popayán: [2.4448, -76.6147], 'Santa Marta': [11.2408, -74.199],
  Villavicencio: [4.142, -73.6266], Montería: [8.7479, -75.8814], Valledupar: [10.4631, -73.2532], Tunja: [5.5353, -73.3678], Sincelejo: [9.3047, -75.3978],
  Tegucigalpa: [14.0723, -87.1921], 'San Pedro Sula': [15.5042, -88.025], 'Ciudad de México': [19.4326, -99.1332], 'Ciudad de Guatemala': [14.6349, -90.5069],
  'San Salvador': [13.6929, -89.2182], Managua: [12.1149, -86.2362], 'San José': [9.9281, -84.0907], 'Ciudad de Panamá': [8.9824, -79.5199], Quito: [-0.1807, -78.4678],
  Lima: [-12.0464, -77.0428], Santiago: [-33.4489, -70.6693], 'Buenos Aires': [-34.6037, -58.3816], Caracas: [10.4806, -66.9036], Madrid: [40.4168, -3.7038],
  Miami: [25.7617, -80.1918], 'Nueva York': [40.7128, -74.006], 'Santo Domingo': [18.4861, -69.9312],
};
// La hora del equipo dice por dónde anda la persona sin pedirle su ubicación
const POR_ZONA = {
  'America/Bogota': 'Bogotá', 'America/Tegucigalpa': 'Tegucigalpa', 'America/Mexico_City': 'Ciudad de México', 'America/Guatemala': 'Ciudad de Guatemala', 'America/El_Salvador': 'San Salvador',
  'America/Managua': 'Managua', 'America/Costa_Rica': 'San José', 'America/Panama': 'Ciudad de Panamá', 'America/Guayaquil': 'Quito', 'America/Lima': 'Lima', 'America/Santiago': 'Santiago',
  'America/Argentina/Buenos_Aires': 'Buenos Aires', 'America/Buenos_Aires': 'Buenos Aires', 'America/Caracas': 'Caracas', 'Europe/Madrid': 'Madrid', 'America/New_York': 'Nueva York', 'America/Santo_Domingo': 'Santo Domingo',
};
const lugarDeZona = (zona) => (typeof zona === 'string' && Object.hasOwn(POR_ZONA, zona) ? POR_ZONA[zona] : 'Bogotá');
const NOMBRES = Object.keys(LUGARES).map(l => [l, new RegExp(`\\b${plano(l).replace(/^ciudad de /, '')}\\b`)]);
const lugarEn = (texto) => { const t = plano(texto); return NOMBRES.find(([, re]) => re.test(t))?.[0] || null; };

// "lightrainshowers_day" → cómo está el cielo
function cielo(simbolo = '') {
  const s = simbolo.replace(/_(day|night|polartwilight)$/, ''), noche = /_night$/.test(simbolo);
  if (/thunder/.test(s)) return { tipo: 'tormenta', dice: 'con tormenta' };
  if (/snow|sleet/.test(s)) return { tipo: 'lluvia', dice: 'con nieve' };
  if (/rain/.test(s)) return { tipo: 'lluvia', dice: /light/.test(s) ? 'con llovizna' : /heavy/.test(s) ? 'con lluvia fuerte' : 'con lluvia' };
  if (s === 'fog') return { tipo: 'nubes', dice: 'con neblina' };
  if (s === 'cloudy') return { tipo: 'nubes', dice: 'nublado' };
  if (s === 'partlycloudy') return { tipo: 'nubes', dice: 'con algunas nubes' };
  if (/clearsky|fair/.test(s)) return noche ? { tipo: 'noche', dice: 'despejado' } : { tipo: 'sol', dice: 'soleado' };
  return { tipo: 'nubes', dice: '' };
}

function leerPronostico(datos) {
  const serie = datos?.properties?.timeseries || [], ahora = serie[0]?.data, temp = ahora?.instant?.details?.air_temperature;
  if (typeof temp !== 'number') return null;
  const hora = ahora.next_1_hours || ahora.next_6_hours, seis = ahora.next_6_hours?.details?.precipitation_amount;
  return { temp: Math.round(temp), ...cielo(hora?.summary?.symbol_code), lloveraPronto: typeof seis === 'number' && seis >= 1 };
}

const guardado = new Map(); // lugar → { valor, vence }
const apagado = () => /^(no|0|false|off)$/i.test(String(process.env.ASISTENTE_CLIMA || '').trim());

// null: no se pudo saber. Nunca inventa ni demora la respuesta más de 5 segundos
async function clima(lugar, { pedir = fetch } = {}) {
  if (apagado() || !Object.hasOwn(LUGARES, lugar)) return null;
  const g = guardado.get(lugar);
  if (g && Date.now() < g.vence) return g.valor;
  if (g?.pendiente) return g.pendiente;
  const [lat, lon] = LUGARES[lugar];
  const pendiente = (async () => {
    try {
      const r = await pedir(`https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${lat}&lon=${lon}`, { headers: { 'User-Agent': AGENTE, Accept: 'application/json' }, signal: AbortSignal.timeout(ESPERA_MS) });
      if (!r.ok) throw new Error(`respondió ${r.status}`);
      const p = leerPronostico(await r.json()), vence = Date.parse(r.headers.get('expires') || '') || 0;
      const valor = p && { lugar, ...p };
      guardado.set(lugar, { valor, vence: Math.max(vence, Date.now() + MINIMO_MS) });
      return valor;
    } catch (e) {
      console.warn(`[CLIMA] No se pudo consultar: ${e.message}`);
      guardado.set(lugar, { valor: null, vence: Date.now() + TRAS_FALLO_MS });
      return null;
    }
  })();
  guardado.set(lugar, { pendiente, vence: 0 });
  return pendiente;
}
const olvidar = () => guardado.clear();

const fraseClima = (c) => `En ${c.lugar} hay ${c.temp} ${Math.abs(c.temp) === 1 ? 'grado' : 'grados'}${c.dice ? ` y está ${c.dice}` : ''}.${c.lloveraPronto && !['lluvia', 'tormenta'].includes(c.tipo) ? ' Puede llover en las próximas horas.' : ''}`;

module.exports = { FUENTE, LUGARES, cielo, clima, fraseClima, leerPronostico, lugarDeZona, lugarEn, olvidar };
