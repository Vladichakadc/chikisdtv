// Todo lo registrado en Pagos con valor es ingreso, sea cual sea su tipo.
// Las cortesías y los cambios de plan en $0 no son un pago: no cambian la suma
// y contarlos bajaría el ticket promedio.
const PUEDE_SER_SIN_COBRO = new Set(['Cortesia', 'Cambio de Plan']);
const esPago = (v) => Number(v.precioVenta) > 0 || !PUEDE_SER_SIN_COBRO.has(v.tipoPago);

module.exports = { esPago };
