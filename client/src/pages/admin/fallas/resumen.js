// Resúmenes de Fallas y Soporte sobre los datos de GET /admin/fallas-cuenta.
export const VENTANA = 90   // días que mide "da problemas"
export const MUCHAS = 3     // desde cuántas fallas en la ventana conviene cambiar la cuenta
export const DIAS_BAJA = 30 // una baja hasta tantos días después se relaciona con la falla
export const SIN_CAUSA = 'Sin definir'
const DEL_CLIENTE = ['Internet del cliente', 'Equipo del cliente']

export const dias = (a, b) => Math.round((new Date(`${b}T00:00:00`) - new Date(`${a}T00:00:00`)) / 86400000)
export const estadoDe = (f) => (f.solucionada ? 'Arreglada' : 'Sin arreglar')
// Manda la causa; mientras no se sepa, lo que pasó (un Fire TV dañado no es
// culpa de la cuenta padre)
const deLaCuenta = (f) => (f.causa ? !DEL_CLIENTE.includes(f.causa) : !f.tipoDelCliente)
const plano = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
export const contiene = (texto, buscado) => plano(buscado).split(/\s+/).every(p => plano(texto).includes(p))

// Varios clientes que reportan la misma cuenta el mismo día son una sola falla
const veces = (l) => new Set(l.map(f => `${f.cuentaId}|${f.fecha}`)).size
const agrupar = (l, clave) => {
  const m = new Map()
  for (const f of l) if (f[clave]) m.set(f[clave], [...(m.get(f[clave]) || []), f])
  return [...m]
}

// `periodo` en días (0 = todo). Lo que sigue sin arreglar se muestra siempre.
export function filtrarFallas(fallas, f, hoy) {
  const pasa = (lista, valor) => !lista.length || lista.includes(valor)
  return fallas.filter(x => (!f.periodo || !x.solucionada || dias(x.fecha, hoy) < f.periodo)
    && pasa(f.estados, estadoDe(x)) && pasa(f.cuentas, x.cuentaId) && pasa(f.tipos, x.tipo) && pasa(f.causas, x.causa || SIN_CAUSA)
    && (!f.buscar.trim() || contiene([x.cliente, x.cuentaId, x.idPantalla, x.detalle, x.solucion].join(' '), f.buscar.trim())))
}

export function diasEnResolver(fallas) {
  const l = fallas.filter(f => f.solucionada)
  return l.length ? Math.round((l.reduce((s, f) => s + dias(f.fecha, f.solucionada), 0) / l.length) * 10) / 10 : null
}

export const contar = (fallas, clave, vacio) => agrupar(fallas.map(f => ({ ...f, [clave]: f[clave] || vacio })), clave)
  .map(([nombre, l]) => ({ nombre, reportes: l.length })).sort((a, b) => b.reportes - a.reportes)

// Pantallas sin servicio hoy, sin sumar dos veces la del cliente si cayó toda la cuenta
export function pantallasAfectadas(fallas) {
  const abiertas = fallas.filter(f => !f.solucionada)
  const total = new Map(), sueltas = new Map()
  for (const f of abiertas) {
    if (!f.idPantalla) total.set(f.cuentaId, Math.max(total.get(f.cuentaId) || 0, f.pantallas))
    else sueltas.set(f.idPantalla, f)
  }
  return [...total.values()].reduce((s, n) => s + n, 0)
    + [...sueltas.values()].reduce((s, f) => s + (total.has(f.cuentaId) ? 0 : f.pantallas), 0)
}

export function porCuenta(fallas, pantallas, hoy) {
  return agrupar(fallas.filter(deLaCuenta), 'cuentaId').map(([cuentaId, l]) => {
    const recientes = veces(l.filter(f => dias(f.fecha, hoy) < VENTANA))
    return {
      id: cuentaId, cuentaId, total: veces(l), recientes,
      abiertas: l.filter(f => !f.solucionada).length,
      diasEnResolver: diasEnResolver(l),
      ultima: l.map(f => f.fecha).sort().at(-1),
      tipoFrecuente: contar(l, 'tipo')[0].nombre,
      pantallas: pantallas.filter(p => p.cuentaId === cuentaId).reduce((s, p) => s + p.pantallas, 0),
      problematica: recientes >= MUCHAS,
    }
  }).sort((a, b) => b.recientes - a.recientes || b.abiertas - a.abiertas || b.total - a.total || a.cuentaId.localeCompare(b.cuentaId, 'es', { numeric: true }))
}

export function porCliente(fallas) {
  return agrupar(fallas, 'customerId').map(([customerId, l]) => ({
    id: customerId, customerId, cliente: l[0].cliente, reportes: l.length,
    abiertas: l.filter(f => !f.solucionada).length,
    ultima: l.map(f => f.fecha).sort().at(-1),
    tipoFrecuente: contar(l, 'tipo')[0].nombre,
    cuentas: [...new Set(l.map(f => f.cuentaId))].join(', '),
  })).sort((a, b) => b.reportes - a.reportes || (a.ultima < b.ultima ? 1 : -1))
}

// Bajas del periodo y cuáles llegaron hasta DIAS_BAJA días después de una falla
// que afectó a ese cliente (la más cercana). Las fallas del internet o del
// equipo del cliente no cuentan: no dependían del servicio.
export function bajasTrasFalla(bajas, fallas, periodo, hoy) {
  const enPeriodo = bajas.filter(b => b.fechaBaja <= hoy && (!periodo || dias(b.fechaBaja, hoy) < periodo))
  const propias = fallas.filter(deLaCuenta)
  const tras = enPeriodo.flatMap((b) => {
    const f = b.customerId && propias
      .filter(x => x.clientes.includes(b.customerId) && x.fecha <= b.fechaBaja && dias(x.fecha, b.fechaBaja) <= DIAS_BAJA)
      .sort((x, y) => (x.fecha < y.fecha ? 1 : -1))[0]
    return f ? [{ ...b, id: b.idBaja, cuentaId: f.cuentaId, tipo: f.tipo, fechaFalla: f.fecha, dias: dias(f.fecha, b.fechaBaja) }] : []
  }).sort((a, b) => (a.fechaBaja < b.fechaBaja ? 1 : -1))
  return { total: enPeriodo.length, porMotivo: enPeriodo.filter(b => b.clave === 'senal' || b.clave === 'soporte').length, tras }
}
