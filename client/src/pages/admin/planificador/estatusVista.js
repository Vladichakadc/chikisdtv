// Lógica pura del panel "Estatus Cliente": filtra, ordena y resume las
// pantallas que muestra el panel. Separada del componente para probarla sin
// React (estatusVista.test.js).
import { calcDias, getRowVariant, getPlanSortVal, parseFechaLocal, DIAS_ALERTA_DEFAULT } from './rowHelpers'

// Estados que el administrador puede filtrar con un clic, en el orden en que
// aparecen en el panel. `deben` no es un estado: es "tiene saldo pendiente",
// y se cruza con cualquiera de los demás.
export const ESTADOS_ESTATUS = [
  { key: 'ALL',      label: 'Todos' },
  { key: 'vencido',  label: 'Vencidos' },
  { key: 'alerta',   label: 'Por vencer' },
  { key: 'vigente',  label: 'Al día' },
  { key: 'cortesia', label: 'Cortesía' },
  { key: 'libre',    label: 'Libres' },
]

export const ESTADO_INFO = {
  vencido:  { label: 'Vencido',    badge: 'error' },
  alerta:   { label: 'Por vencer', badge: 'warning' },
  vigente:  { label: 'Al día',     badge: 'success' },
  cortesia: { label: 'Cortesía',   badge: 'orange' },
  libre:    { label: 'Libre',      badge: 'neutral' },
}

export const VISTA_INICIAL = {
  busqueda: '',
  estado: [], // vacío = todos
  soloDeben: false,
  orden: { key: 'dias', dir: 'asc' },
}

// Días que le quedan al plan real de una pantalla (negativo = vencido)
export const diasRestantes = (p) => calcDias(p.duracionReal) ?? p.diasVencimientoReal ?? null

// Porcentaje del plan ya consumido entre inicio y fin reales (0–100), o null
// si faltan fechas. Alimenta la barra de vigencia de cada fila.
export function progresoPlan(p, hoy = new Date()) {
  const ini = p.inicioReal ? parseFechaLocal(p.inicioReal) : null
  const fin = p.duracionReal ? parseFechaLocal(p.duracionReal) : null
  if (!ini || !fin) return null
  const total = fin - ini
  if (total <= 0) return 100
  const h = new Date(hoy); h.setHours(0, 0, 0, 0)
  return Math.min(100, Math.max(0, Math.round(((h - ini) / total) * 100)))
}

export const tieneDeuda = (p) => !!p.debe

export function nombreCompleto(p) {
  return [p.nombre, p.apellido].filter(Boolean).join(' ').trim()
}

function coincide(p, q) {
  if (!q) return true
  const campos = [
    p.nombre, p.apellido, nombreCompleto(p), [p.apellido, p.nombre].filter(Boolean).join(' '),
    p.nickname, p.customerId, p.idPantalla, p.cuentaId, p.cuenta, p.tipoPlan,
  ]
  return campos.some(c => String(c || '').toLowerCase().includes(q))
}

// Valor por el que se ordena cada columna del panel
function valorOrden(p, key) {
  switch (key) {
    case 'cliente': return (nombreCompleto(p) || p.nickname || '').toLowerCase() || null
    case 'pantalla': return p.idPantalla || null
    case 'plan': return getPlanSortVal(p, 'tipoPlan')
    case 'dias': return p._dias
    // Primero el saldo en pesos y luego el de dólares (no se mezclan monedas)
    case 'deuda': return p.debe ? [Number(p.montoDebe) || 0, Number(p.montoDebeUSD) || 0] : null
    default: return p[key] ?? null
  }
}

function comparar(a, b) {
  if (Array.isArray(a)) {
    for (let i = 0; i < a.length; i++) {
      const c = comparar(a[i], b[i])
      if (c !== 0) return c
    }
    return 0
  }
  if (typeof a === 'string') return a.localeCompare(String(b), 'es', { sensitivity: 'base', numeric: true })
  return a - b
}

/**
 * Calcula lo que muestra el panel.
 * @param {Array} pantallas filas del Planificador (ya filtradas por la tabla principal)
 * @param {object} vista { busqueda, estado, soloDeben, orden: { key, dir } }
 * @param {number} diasAlerta días de alerta del servidor
 * @returns {{ filas, conteos, totales }}
 *   conteos: cuántas filas hay de cada estado (con la búsqueda aplicada, sin el
 *   filtro de estado) para pintar los contadores de los botones de filtro.
 *   totales: cartera COP/USD de las filas visibles.
 */
export function calcularEstatus(pantallas, vista = VISTA_INICIAL, diasAlerta = DIAS_ALERTA_DEFAULT) {
  const q = String(vista.busqueda || '').trim().toLowerCase()
  const base = (pantallas || [])
    .filter(p => coincide(p, q))
    .map(p => ({ ...p, _estado: getRowVariant(p, diasAlerta), _dias: diasRestantes(p) }))

  const conteos = { ALL: base.length, vencido: 0, alerta: 0, vigente: 0, cortesia: 0, libre: 0, deben: 0 }
  for (const p of base) {
    conteos[p._estado] = (conteos[p._estado] || 0) + 1
    if (tieneDeuda(p)) conteos.deben++
  }

  let filas = base
  if (vista.estado?.length) filas = filas.filter(p => vista.estado.includes(p._estado))
  if (vista.soloDeben) filas = filas.filter(tieneDeuda)

  const { key, dir } = vista.orden || {}
  if (key) {
    const signo = dir === 'desc' ? -1 : 1
    filas = [...filas].sort((a, b) => {
      const va = valorOrden(a, key)
      const vb = valorOrden(b, key)
      if (va !== vb) {
        // Los vacíos siempre al final, sin importar la dirección
        if (va == null) return 1
        if (vb == null) return -1
        const cmp = comparar(va, vb)
        if (cmp !== 0) return cmp * signo
      }
      return String(a.idPantalla).localeCompare(String(b.idPantalla), 'es', { numeric: true })
    })
  }

  const totales = filas.reduce((t, p) => {
    if (!tieneDeuda(p)) return t
    t.cop += Number(p.montoDebe) || 0
    t.usd += Number(p.montoDebeUSD) || 0
    return t
  }, { cop: 0, usd: 0 })

  return { filas, conteos, totales }
}

// Siguiente orden al hacer clic en el encabezado de una columna:
// ascendente → descendente → vuelve al orden por urgencia.
export function siguienteOrden(actual, key) {
  if (actual?.key !== key) return { key, dir: 'asc' }
  if (actual.dir === 'asc') return { key, dir: 'desc' }
  return VISTA_INICIAL.orden
}

// Opciones de orden para el celular, donde no hay encabezados de tabla que
// tocar. El valor es "columna:dirección".
export const ORDENES_MOVIL = [
  { value: 'dias:asc',     label: 'Vence primero' },
  { value: 'cliente:asc',  label: 'Cliente (A a Z)' },
  { value: 'pantalla:asc', label: 'Pantalla' },
  { value: 'plan:asc',     label: 'Tipo de plan' },
  { value: 'deuda:desc',   label: 'Mayor deuda' },
]

export const claveOrden = (orden) => (orden ? `${orden.key}:${orden.dir}` : '')

export function ordenDesdeValor(valor) {
  const [key, dir] = String(valor || '').split(':')
  if (!key || (dir !== 'asc' && dir !== 'desc')) return VISTA_INICIAL.orden
  return { key, dir }
}
