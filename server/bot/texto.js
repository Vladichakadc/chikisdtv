// Texto en el formato que entiende el asistente: sin tildes ni mayúsculas.
const plano = (t) => String(t ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
// El guion se conserva: los códigos de pantalla son "M1-2"
const palabras = (t) => plano(t).split(/[^a-z0-9-]+/).map(w => w.replace(/^-+|-+$/g, '')).filter(Boolean);
// Raíz corta: une "vencidos" con "vencidas" y "congela" con "congelado"
const raiz = (w) => (/\d/.test(w) ? w : w.replace(/(es|[oa]s?|s)$/, '').slice(0, 6));

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const dias = (n) => `${n} día${n === 1 ? '' : 's'}`;
const cop = (n) => `$${Math.round(Number(n) || 0).toLocaleString('es-CO')}`;
const usd = (n) => `US$${Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
// Cada moneda por separado: nunca se convierten ni se suman
const deuda = (c, u) => [Number(c) > 0 && cop(c), Number(u) > 0 && usd(u)].filter(Boolean).join(' + ');
const vence = (d) => (d == null ? 'sin fecha de fin' : d < 0 ? `venció hace ${dias(-d)}` : d === 0 ? 'vence hoy' : d === 1 ? 'vence mañana' : `vence en ${dias(d)}`);

const MAX_FILAS = 6;
const MAX_VER_MAS = 40;
// index.js corta la lista: 6 filas, o hasta 40 si piden "ver más"
const recortar = (filas) => ({ filas, lista: true });
const ruta = (id) => (id ? `/admin/clients/${encodeURIComponent(String(id).trim())}` : null);

module.exports = { MAX_FILAS, MAX_VER_MAS, MESES, plano, palabras, raiz, dias, cop, usd, deuda, vence, recortar, ruta };
