// Lo que comparten todas las tablas (sin React, para probarlo). Los colores de
// cada módulo están en components/ui/tabla.css, por [data-modulo].
const MODULOS = [
  [/clients|analisis-clientes|retencion|clientes?\//, 'clientes'], [/subscriptions/, 'suscripciones'], [/planificador/, 'planificador'], [/fallas/, 'fallas'], [/bajas/, 'bajas'],
  [/payments|analisis-pagos/, 'pagos'], [/plans/, 'planes'], [/ventas-dispositivos|analisis-dispositivos/, 'equipos'], [/devices|analisis-inventario/, 'inventario'],
  [/cuentas-padre/, 'cuentas'], [/costo-pantalla/, 'costos'], [/proyeccion-recargas/, 'recargas'],
]
export const moduloDe = (ruta = '') => MODULOS.find(([re]) => re.test(ruta))?.[1] || 'general'

// Al ordenar, cada fila se desliza desde donde estaba a su lugar nuevo, para no
// perderla de vista. En tablas largas solo las que se ven; con “reducir movimiento”, ninguna.
const MAX_FILAS = 80
function deslizar(tabla, ordenar) {
  const filas = tabla?.tBodies?.[0]?.rows
  if (!filas || filas.length > 400 || !filas[0]?.animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return ordenar()
  const antes = new Map([...filas].map(f => [f, f.offsetTop]))
  ordenar()
  // React ya puso las filas en orden cuando llega el siguiente cuadro
  requestAnimationFrame(() => {
    const caja = tabla.parentElement, desde = caja.scrollTop - 60, hasta = caja.scrollTop + caja.clientHeight + 60
    let n = 0
    for (const f of tabla.tBodies[0].rows) {
      const y = f.offsetTop
      if (y < desde || y > hasta || !antes.has(f) || antes.get(f) === y) continue
      if (++n > MAX_FILAS) break
      // Las que vienen de muy lejos entran desde el borde, no cruzan toda la tabla
      const dy = Math.max(-caja.clientHeight, Math.min(caja.clientHeight, antes.get(f) - y))
      f.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 250, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' })
    }
  })
  return undefined
}

// Un encabezado que ordena: también con el teclado, y dicho al lector de pantalla
export const propsOrden = (activa, dir, ordenar) => ({
  scope: 'col', tabIndex: 0, 'aria-sort': activa ? (dir === 'asc' ? 'ascending' : 'descending') : 'none', onClick: (e) => deslizar(e?.currentTarget?.closest?.('table'), ordenar),
  onKeyDown: (e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); deslizar(e.currentTarget.closest?.('table'), ordenar) } },
})

const numero = (v) => (v == null || v === '' || typeof v === 'object' || Number.isNaN(Number(v)) ? null : Number(v))
export const sumar = (filas, clave) => filas.reduce((s, f) => s + (numero(f[clave]) || 0), 0)
// Qué tan larga va la barra de una celda frente a la mayor de su columna
export const mayorDe = (filas, clave) => Math.max(0, ...filas.map(f => Math.abs(numero(f[clave]) || 0)))
export const parteDe = (valor, mayor) => { const n = numero(valor); return n == null || !(mayor > 0) ? 0 : Math.round((Math.abs(n) / mayor) * 1000) / 1000 }
