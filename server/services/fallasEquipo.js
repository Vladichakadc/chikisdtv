// Fallas por equipo y por dónde estuvo el problema, para el asistente. La página
// hace lo mismo en client/src/pages/admin/fallas/resumen.js (porEquipo): si
// cambias una regla, cámbiala en los dos. fallasEquipo.test.js las compara.
const SIN_EQUIPO = 'Equipo sin anotar', POCOS = 5;

function contar(l, clave, vacio) {
  const m = new Map();
  for (const f of l) { const k = f[clave] || vacio; m.set(k, (m.get(k) || 0) + 1); }
  return [...m].map(([nombre, reportes]) => ({ nombre, reportes })).sort((a, b) => b.reportes - a.reportes);
}

function porEquipo(fallas, pantallas) {
  const usan = new Map();
  for (const p of pantallas) if (p.customerId) usan.set(p.customerId, p.equipo || SIN_EQUIPO);
  const m = new Map();
  for (const f of fallas) if (f.idPantalla) m.set(f.equipo || SIN_EQUIPO, [...(m.get(f.equipo || SIN_EQUIPO) || []), f]);
  return [...m].map(([nombre, l]) => {
    const clientes = [...usan.values()].filter(e => e === nombre).length, conFalla = new Set(l.map(f => f.customerId).filter(id => usan.get(id) === nombre)).size;
    return { nombre, reportes: l.length, abiertas: l.filter(f => !f.solucionada).length, clientes, conFalla, pct: clientes ? Math.round((conFalla / clientes) * 1000) / 10 : null, tipoFrecuente: contar(l, 'tipo', 'Otra')[0].nombre };
  }).sort((a, b) => (a.nombre === SIN_EQUIPO) - (b.nombre === SIN_EQUIPO) || (b.clientes >= POCOS) - (a.clientes >= POCOS) || (b.pct ?? 0) - (a.pct ?? 0) || b.reportes - a.reportes);
}

module.exports = { porEquipo, contar, SIN_EQUIPO, POCOS };
