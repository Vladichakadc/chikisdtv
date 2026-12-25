// Filtros que llegan en la URL como JSON: { motivos: ['economico'], … }.
// Devuelve solo las claves permitidas, o null si el formato no es el esperado.
function leerFiltros(texto, claves) {
  if (!texto) return {};
  try {
    const f = JSON.parse(texto);
    if (!f || typeof f !== 'object' || Array.isArray(f)) return null;
    const out = {};
    for (const k of claves) {
      if (f[k] === undefined) continue;
      if (!Array.isArray(f[k]) || f[k].some(v => typeof v !== 'string')) return null;
      out[k] = f[k];
    }
    return out;
  } catch {
    return null;
  }
}

module.exports = { leerFiltros };
