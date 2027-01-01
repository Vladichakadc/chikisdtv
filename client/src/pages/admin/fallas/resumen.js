// Resúmenes de Fallas y Soporte sobre los datos de GET /admin/fallas-cuenta.
export const VENTANA = 90   // días que mide "da problemas"
export const MUCHAS = 3     // desde cuántas fallas en la ventana conviene cambiar la cuenta
export const DIAS_BAJA = 30 // una baja hasta tantos días después se relaciona con la falla
export const SIN_CAUSA = 'Sin definir'

export const dias = (a, b) => Math.round((new Date(`${b}T00:00:00`) - new Date(`${a}T00:00:00`)) / 86400000)
export const estadoDe = (f) => (f.solucionada ? 'Arreglada' : 'Sin arreglar')
// `origen` lo decide el servidor (utils/catalogoFallas.js) según la causa
const deLaCuenta = (f) => f.origen === 'cuenta'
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
export const pantallasAfectadas = (fallas) => pantallasDe(fallas.filter(f => !f.solucionada))
export function pantallasDe(abiertas) {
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

// ¿Qué equipo falla más? Solo lo que reportó un cliente: si cae toda la cuenta, el
// equipo no tiene que ver. Cuántos clientes tienen cada equipo es lo que permite
// comparar: el más vendido siempre tendrá más reportes. La misma regla está en
// server/services/fallasEquipo.js (fallasEquipo.test.js compara las dos).
export const SIN_EQUIPO = 'Equipo sin anotar', POCOS = 5
export function porEquipo(fallas, pantallas) {
  const usan = new Map()
  for (const p of pantallas) if (p.customerId) usan.set(p.customerId, p.equipo || SIN_EQUIPO)
  const m = new Map()
  for (const f of fallas) if (f.idPantalla) m.set(f.equipo || SIN_EQUIPO, [...(m.get(f.equipo || SIN_EQUIPO) || []), f])
  return [...m].map(([nombre, l]) => {
    const clientes = [...usan.values()].filter(e => e === nombre).length, conFalla = new Set(l.map(f => f.customerId).filter(id => usan.get(id) === nombre)).size
    return { nombre, reportes: l.length, abiertas: l.filter(f => !f.solucionada).length, clientes, conFalla, pct: clientes ? Math.round((conFalla / clientes) * 1000) / 10 : null, tipoFrecuente: contar(l, 'tipo', 'Otra')[0].nombre }
  }).sort((a, b) => (a.nombre === SIN_EQUIPO) - (b.nombre === SIN_EQUIPO) || (b.clientes >= POCOS) - (a.clientes >= POCOS) || (b.pct ?? 0) - (a.pct ?? 0) || b.reportes - a.reportes)
}

// Bajas del periodo y cuáles llegaron hasta DIAS_BAJA días después de una falla
// que afectó a ese cliente (la más cercana). Las fallas del
// cliente (su equipo, su internet o el uso) no cuentan: no dependían del servicio.
// Si un cliente tumbó la cuenta completa, a los demás sí les falló el servicio.
export function bajasTrasFalla(bajas, fallas, periodo, hoy) {
  const enPeriodo = bajas.filter(b => b.fechaBaja <= hoy && (!periodo || dias(b.fechaBaja, hoy) < periodo))
  const propias = fallas.filter(f => f.origen !== 'cliente' || !f.idPantalla)
  const tras = enPeriodo.flatMap((b) => {
    const f = b.customerId && propias
      .filter(x => x.clientes.includes(b.customerId) && x.fecha <= b.fechaBaja && dias(x.fecha, b.fechaBaja) <= DIAS_BAJA)
      .sort((x, y) => (x.fecha < y.fecha ? 1 : -1))[0]
    return f ? [{ ...b, id: b.idBaja, cuentaId: f.cuentaId, tipo: f.tipo, fechaFalla: f.fecha, dias: dias(f.fecha, b.fechaBaja) }] : []
  }).sort((a, b) => (a.fechaBaja < b.fechaBaja ? 1 : -1))
  return { total: enPeriodo.length, porMotivo: enPeriodo.filter(b => b.clave === 'senal' || b.clave === 'soporte').length, tras }
}

// Lo que muestra el Dashboard, con las mismas reglas de esta página: los últimos
// VENTANA días más lo que siga sin arreglar.
const SIN_FILTRO = { periodo: VENTANA, buscar: '', estados: [], cuentas: [], tipos: [], causas: [] }
export function paraDashboard({ fallas, pantallas, bajas, hoy }) {
  const l = filtrarFallas(fallas, SIN_FILTRO, hoy), abiertas = l.filter(f => !f.solucionada).sort((a, b) => (a.fecha < b.fecha ? -1 : 1))
  const edad = (f) => dias(f.fecha, hoy)
  return {
    hoy, total: fallas.length, abiertas, afectadas: pantallasAfectadas(l), masAntigua: abiertas[0] ? edad(abiertas[0]) : null,
    // El cambio compara solo por fecha: 90 días contra los 90 anteriores
    recientes: fallas.filter(f => edad(f) < VENTANA).length, antes: fallas.filter(f => edad(f) >= VENTANA && edad(f) < VENTANA * 2).length,
    promedio: diasEnResolver(l), tipos: contar(l, 'tipo', 'Otra'), causas: contar(l, 'causa', SIN_CAUSA), registros: l.length,
    cuentas: porCuenta(l, pantallas, hoy), meses: reportesPorMes(fallas, hoy), trasFalla: bajasTrasFalla(bajas, fallas, 365, hoy),
    ultimasBajas: bajas.filter(b => b.fechaBaja <= hoy).sort((a, b) => (a.fechaBaja < b.fechaBaja ? 1 : -1)),
  }
}

// Los últimos `cuantos` meses, también los que no tuvieron fallas
export function reportesPorMes(fallas, hoy, cuantos = 12) {
  const [a, m] = hoy.split('-').map(Number)
  return Array.from({ length: cuantos }, (_, i) => {
    const d = new Date(a, m - cuantos + i, 1), mes = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    return { mes, reportes: fallas.filter(f => f.fecha.startsWith(mes)).length, parcial: i === cuantos - 1 }
  })
}
