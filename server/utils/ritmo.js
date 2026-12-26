// Cambio de los últimos 3 valores frente a los 3 anteriores, en %. Se comparan
// sumas y no un promedio de porcentajes: subir 100% y bajar 50% deja igual,
// pero el promedio de los dos daría +25%.
const suma = (l) => l.reduce((s, v) => s + (Number(v) || 0), 0);

function cambioTrimestral(valores) {
  if (valores.length < 6) return null;
  const antes = suma(valores.slice(-6, -3));
  return antes > 0 ? Number((((suma(valores.slice(-3)) - antes) / antes) * 100).toFixed(1)) : null;
}

module.exports = { cambioTrimestral };
