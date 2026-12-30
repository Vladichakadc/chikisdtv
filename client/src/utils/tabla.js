// Lo que comparten todas las tablas (sin React, para probarlo). Los colores de
// cada módulo están en components/ui/tabla.css, por [data-modulo].
const MODULOS = [
  [/clients|analisis-clientes|retencion|clientes?\//, 'clientes'], [/subscriptions/, 'suscripciones'], [/planificador/, 'planificador'], [/fallas/, 'fallas'], [/bajas/, 'bajas'],
  [/payments|analisis-pagos/, 'pagos'], [/plans/, 'planes'], [/ventas-dispositivos|analisis-dispositivos/, 'equipos'], [/devices|analisis-inventario/, 'inventario'],
  [/cuentas-padre/, 'cuentas'], [/costo-pantalla/, 'costos'], [/proyeccion-recargas/, 'recargas'],
]
export const moduloDe = (ruta = '') => MODULOS.find(([re]) => re.test(ruta))?.[1] || 'general'

// Un encabezado que ordena: también con el teclado, y dicho al lector de pantalla
export const propsOrden = (activa, dir, ordenar) => ({
  scope: 'col', tabIndex: 0, 'aria-sort': activa ? (dir === 'asc' ? 'ascending' : 'descending') : 'none', onClick: ordenar,
  onKeyDown: (e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); ordenar() } },
})

const numero = (v) => (v == null || v === '' || typeof v === 'object' || Number.isNaN(Number(v)) ? null : Number(v))
export const sumar = (filas, clave) => filas.reduce((s, f) => s + (numero(f[clave]) || 0), 0)
// Qué tan larga va la barra de una celda frente a la mayor de su columna
export const mayorDe = (filas, clave) => Math.max(0, ...filas.map(f => Math.abs(numero(f[clave]) || 0)))
export const parteDe = (valor, mayor) => { const n = numero(valor); return n == null || !(mayor > 0) ? 0 : Math.round((Math.abs(n) / mayor) * 1000) / 1000 }
