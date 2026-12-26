// Validaciones y fechas compartidas por los formularios del panel.
// Sin base de datos, para poder probarlo aislado (tests/validaciones.test.js).
const { CANALES } = require('./canales');

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

// true solo para una fecha YYYY-MM-DD que existe en el calendario
// ("2026-13-45" o "2026-02-30" no pasan)
function fechaValida(valor) {
  const m = String(valor || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return false;
  const [a, me, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (me < 1 || me > 12 || d < 1) return false;
  return d <= new Date(a, me, 0).getDate();
}

// Suma meses a YYYY-MM-DD como EDATE de Excel: si el día no existe en el mes
// de llegada se usa el último día de ese mes (31-ene + 1 mes = 28/29-feb,
// no 3-mar como hace Date.setMonth)
function sumarMeses(fecha, meses) {
  const m = String(fecha || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  const n = Math.trunc(Number(meses));
  if (!m || !Number.isFinite(n)) return null;
  const total = Number(m[1]) * 12 + (Number(m[2]) - 1) + n;
  const anio = Math.floor(total / 12);
  const mes = total - anio * 12; // 0..11
  const ultimoDia = new Date(anio, mes + 1, 0).getDate();
  const dia = Math.min(Number(m[3]), ultimoDia);
  return [anio, String(mes + 1).padStart(2, '0'), String(dia).padStart(2, '0')].join('-');
}

// Año y mes facturados de una venta. Por defecto salen de la fecha del pago,
// pero si el formulario los trae se respetan (un pago del 28-dic puede ser el
// mes de Enero del año siguiente). Antes el año siempre se pisaba con el de la fecha.
// Año del mes facturado cuando el formulario trae el mes pero no el año (la
// renovación del Planificador): el del mes más cercano a la fecha del pago.
// Pago del 28-dic-2026 por Enero → 2027; pago del 3-ene-2027 por Diciembre → 2026.
function anioDelMesFacturado(anioPago, mesPago, mesFacturado) {
  const i = MESES.findIndex(x => x.toLowerCase() === String(mesFacturado || '').trim().toLowerCase());
  if (i < 0) return anioPago;
  const diff = (i + 1) - mesPago; // -11..11
  if (diff > 6) return anioPago - 1;
  if (diff < -6) return anioPago + 1;
  return anioPago;
}

function anioMesVenta(fecha, anio, mes) {
  const out = {};
  const m = String(fecha || '').match(/^(\d{4})-(\d{2})-\d{2}/);
  const anioTxt = String(anio ?? '').trim();
  const mesTxt = String(mes ?? '').trim();
  if (/^\d{4}$/.test(anioTxt)) out.anio = anioTxt;
  else if (m) out.anio = String(anioDelMesFacturado(Number(m[1]), Number(m[2]), mesTxt));
  if (mesTxt) out.mes = mesTxt;
  else if (m) {
    const i = Number(m[2]) - 1;
    if (i >= 0 && i < 12) out.mes = MESES[i];
  }
  return out;
}

// Revisa los valores ya convertidos de la edición de una pantalla del
// Planificador. Devuelve el mensaje de error o null.
function errorEdicionPlanificador(u) {
  if (u.pantallas !== undefined && u.pantallas !== null && (!Number.isInteger(u.pantallas) || u.pantallas < 1)) {
    return 'El número de pantallas debe ser un entero mayor o igual a 1';
  }
  if (u.duracionPlan !== undefined && u.duracionPlan !== null && (!Number.isInteger(u.duracionPlan) || u.duracionPlan < 0)) {
    return 'La duración del plan debe ser un número de meses mayor o igual a 0';
  }
  for (const f of ['montoDebe', 'montoDebeUSD']) {
    const v = u[f];
    if (v !== undefined && v !== null && (!Number.isFinite(v) || v < 0)) {
      return `El monto que debe (${f === 'montoDebeUSD' ? 'USD' : 'COP'}) debe ser un número mayor o igual a 0`;
    }
  }
  if (u.debeDesde && (!fechaValida(u.debeDesde) || u.debeDesde > new Date().toLocaleDateString('en-CA'))) {
    return 'La fecha "Debe desde" no es válida o es posterior a hoy';
  }
  for (const f of ['inicioReal', 'duracionReal']) {
    if (u[f] && !fechaValida(u[f])) return `La fecha ${f === 'inicioReal' ? 'de inicio' : 'de fin'} no es válida (usa AAAA-MM-DD)`;
  }
  if (u.inicioReal && u.duracionReal && u.duracionReal < u.inicioReal) {
    return 'La fecha de fin no puede ser anterior a la fecha de inicio';
  }
  return null;
}

// Revisa una venta (módulo Pagos) ya saneada. En el alta la fecha es
// obligatoria; en la edición solo se revisa lo que llega. Devuelve mensaje o null.
function errorVenta(data, { nueva = false } = {}) {
  if (nueva && !data.fecha) return 'La fecha del pago es obligatoria';
  if (data.fecha && !fechaValida(data.fecha)) return 'La fecha del pago no es válida (usa AAAA-MM-DD)';
  if (data.fechaAlta && !fechaValida(data.fechaAlta)) return 'La fecha de alta no es válida (usa AAAA-MM-DD)';
  if (data.precioVenta !== undefined && data.precioVenta !== null && (!Number.isFinite(data.precioVenta) || data.precioVenta < 0)) {
    return 'El precio de venta debe ser un número mayor o igual a 0';
  }
  for (const f of ['pantallas', 'itemQuantity']) {
    const v = data[f];
    if (v !== undefined && v !== null && (!Number.isInteger(v) || v < 1)) {
      return `${f === 'pantallas' ? 'Pantallas' : 'Cantidad'} debe ser un número entero mayor o igual a 1`;
    }
  }
  if (data.anio !== undefined && data.anio !== null && !/^\d{4}$/.test(String(data.anio))) return 'El año debe tener 4 dígitos';
  if (data.mes && !MESES.some(m => m.toLowerCase() === String(data.mes).trim().toLowerCase())) return 'El mes no es válido';
  return null;
}

// Revisa el formulario de la Tabla Clientes. En el alta el ID y el nombre son
// obligatorios; un cliente no puede ser su propio referido. Devuelve mensaje o null.
function errorTablaCliente(body, { nueva = false, customerId } = {}) {
  const id = String((nueva ? body.customerId : customerId) ?? '').trim();
  if (nueva && !id) return 'El ID del cliente es obligatorio';
  if ((nueva || body.nombre !== undefined) && !String(body.nombre ?? '').trim()) return 'El nombre del cliente es obligatorio';
  const referido = String(body.referido ?? '').trim();
  if (referido && id && referido === id) return 'Un cliente no puede ser su propio referido';
  if (body.canal && !CANALES.includes(body.canal)) return 'Elige de la lista cómo llegó el cliente';
  return null;
}

// Revisa el formulario manual del módulo Bajas. En el alta el motivo es
// obligatorio (como en la baja desde el Planificador). Devuelve mensaje o null.
function errorBaja(body, { nueva = false } = {}) {
  const motivo = String(body.motivo ?? '').trim();
  if (nueva && !motivo) return 'Elige el motivo de la baja';
  if (motivo === 'Otro motivo' && !String(body.observaciones ?? '').trim()) return 'Con "Otro motivo", escribe en las observaciones cuál fue';
  for (const [f, nombre] of [['fechaBaja', 'de baja'], ['fecha', 'inicial']]) {
    if (body[f] && !fechaValida(String(body[f]).trim())) return `La fecha ${nombre} no es válida (usa AAAA-MM-DD)`;
  }
  for (const f of ['pantallas', 'itemQuantity']) {
    const v = body[f];
    if (v !== undefined && v !== null && v !== '' && (!Number.isInteger(Number(v)) || Number(v) < 1)) {
      return `${f === 'pantallas' ? 'Pantallas' : 'Cantidad'} debe ser un número entero mayor o igual a 1`;
    }
  }
  return null;
}

// Revisa el formulario de Planes. En la edición solo se revisa lo que llega.
function errorPlan(body, { nuevo = false } = {}) {
  if ((nuevo || body.nombre !== undefined) && !String(body.nombre ?? '').trim()) return 'El nombre del plan es obligatorio';
  if (nuevo || body.precio !== undefined) {
    const p = Number(body.precio);
    if (body.precio === '' || body.precio === null || !Number.isFinite(p) || p < 0) return 'El precio debe ser un número mayor o igual a 0';
  }
  for (const [f, nombre] of [['duracionDias', 'La duración (días)'], ['numeroPantallas', 'El número de pantallas']]) {
    if (body[f] === undefined) continue;
    const n = Number(body[f]);
    if (!Number.isInteger(n) || n < 1) return `${nombre} debe ser un número entero mayor o igual a 1`;
  }
  return null;
}

// Tope de unidades por registro y por lote del Inventario de Equipos
const MAX_CANTIDAD_INVENTARIO = 50;

// Revisa la cantidad (ya convertida a número) de un equipo de inventario.
function errorCantidadInventario(cantidad) {
  if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > MAX_CANTIDAD_INVENTARIO) {
    return `La cantidad debe ser un número entero entre 1 y ${MAX_CANTIDAD_INVENTARIO}`;
  }
  return null;
}

module.exports = { MAX_CANTIDAD_INVENTARIO, errorCantidadInventario, MESES, fechaValida, sumarMeses, anioMesVenta, anioDelMesFacturado, errorEdicionPlanificador, errorVenta, errorTablaCliente, errorBaja, errorPlan };
