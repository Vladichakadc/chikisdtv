// Regla de negocio: la garantía cubre 1 año desde la fecha de venta.
// Se calcula siempre a partir de `fecha` (no se acepta valor manual) para que
// una venta que cumpla el año pase sola de SI a NO.
function computeGarantia(fecha) {
  if (!fecha) return 'NO';
  const f = new Date(fecha);
  if (isNaN(f.getTime())) return 'NO';
  const limite = new Date();
  limite.setFullYear(limite.getFullYear() - 1);
  return f >= limite ? 'SI' : 'NO';
}

module.exports = { computeGarantia };
