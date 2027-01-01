// «Bogota», «BOGOTÁ» y «bogotá» son el mismo lugar: se usa la forma más escrita.
// Recibe todos los valores guardados y devuelve la función que da el nombre de uno.
const txt = (v) => String(v ?? '').trim();
const clave = (t) => txt(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const palabras = (t) => txt(t).toLowerCase().replace(/(^|\s)\S/g, x => x.toUpperCase());
function nombrador(valores) {
  const m = new Map();
  for (const v of valores.map(txt).filter(Boolean)) { const k = clave(v), n = palabras(v); if (!m.has(k)) m.set(k, new Map()); m.get(k).set(n, (m.get(k).get(n) || 0) + 1); }
  const elegido = new Map([...m].map(([k, l]) => [k, [...l].sort((a, b) => b[1] - a[1] || b[0].localeCompare(a[0], 'es'))[0][0]]));
  return (v) => elegido.get(clave(v)) || null;
}
module.exports = { nombrador };
