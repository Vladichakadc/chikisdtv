// Cifras de las tarjetas de Inventario Equipos. Reciben las filas YA filtradas,
// así las tarjetas siempre hablan de lo mismo que muestra la tabla.

const num = (v) => Number(v) || 0
const unidadesDe = (r) => Number(r.cantidad) || 1
const suma = (filas, fn) => filas.reduce((s, r) => s + fn(r), 0)

// “vendido”, “VENDIDO” y “Vendido” son el mismo estado: en el filtro sale una vez
const CONOCIDOS = ['En Bodega', 'Vendido', 'Averiado', 'En Garantía']
const simple = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

// Estado tal como lo muestra la tabla: una venta asociada manda sobre el estado manual
export function estadoVisible(r) {
  if (r.venta) return 'Vendido'
  const estado = (r.estado || '').trim()
  return CONOCIDOS.find(e => simple(e) === simple(estado)) || estado || 'Vendido'
}

export function resumenInventario(filas) {
  const bodega = filas.filter(r => estadoVisible(r) === 'En Bodega')
  const vendidas = filas.filter(r => estadoVisible(r).toLowerCase() === 'vendido')
  const unidades = suma(filas, unidadesDe)
  const enBodega = suma(bodega, unidadesDe)
  const vendidos = suma(vendidas, unidadesDe)

  // Realizado: solo ventas asociadas por serie, con el precio REAL de la venta
  const conVenta = filas.filter(r => r.venta && r.venta.precioVenta != null)
  const ingresosRealizados = suma(conVenta, r => num(r.venta.precioVenta))
  const gananciaRealizada = ingresosRealizados - suma(conVenta, r => num(r.costoUniCOP))

  return {
    unidades,
    referencias: new Set(filas.map(r => r._ref || (r.descripcion || 'Sin referencia').trim())).size,
    enBodega,
    vendidos,
    // Averiados, en garantía, etc.: ni disponibles ni vendidos
    otros: unidades - enBodega - vendidos,
    inversion: suma(filas, r => num(r.costoTotalCOP)),
    gananciaPotencial: suma(bodega, r => num(r.ganancia)),
    capitalBodega: suma(bodega, r => num(r.costoTotalCOP)),
    valorVentaBodega: suma(bodega, r => num(r.precioSugerido) * unidadesDe(r)),
    unidadesConVenta: conVenta.length,
    ingresosRealizados,
    gananciaRealizada,
    margenRealizado: ingresosRealizados > 0 ? (gananciaRealizada / ingresosRealizados) * 100 : null,
  }
}

export function resumenDispositivos(filas) {
  const activos = filas.filter(d => d.activo).length
  return {
    total: filas.length,
    activos,
    inactivos: filas.length - activos,
    firetv: filas.filter(d => /smart tv|fire/i.test(d.tipo || '')).length,
  }
}
