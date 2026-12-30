// Buscar páginas, clientes, cuentas padre y equipos por serial mientras se escribe. Todo ocurre aquí,
// sin preguntarle al servidor por cada letra.
import { paginas } from '../../layouts/navegacion'

export const plano = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
const palabras = (s) => plano(s).split(/[^a-z0-9]+/).filter(Boolean)
// Ramírez y ramires, Vélez y belez
const sonido = (p) => p.replace(/h/g, '').replace(/v/g, 'b').replace(/z|c(?=[ei])/g, 's').replace(/qu(?=[ei])|c(?!h)/g, 'k').replace(/ll|y/g, 'i').replace(/(.)\1/g, '$1')

// Otras palabras con las que se busca cada página
export const OTROS_NOMBRES = {
  '/admin': 'inicio principal resumen tablero panel',
  '/admin/planificador': 'pantallas vencimientos vencidos renovar libres cupos agenda calendario',
  '/admin/clients': 'contactos personas telefonos directorio',
  '/admin/analisis-clientes': 'ciudades paises mejores',
  '/admin/retencion': 'permanencia cuanto duran siguen',
  '/admin/fallas': 'soporte reportes problemas danos guias noc centro operaciones',
  '/admin/subscriptions': 'planes activos vigentes',
  '/admin/bajas': 'cancelaciones retiros se fueron regreso',
  '/admin/analisis-bajas': 'cancelaciones motivos por que se van',
  '/admin/payments': 'ventas renovaciones activaciones cobros ingresos nequi dinero plata',
  '/admin/analisis-pagos': 'ventas ingresos medios de pago nequi bancolombia',
  '/admin/plans': 'precios tarifas mensual semestral anual ofertas',
  '/admin/ventas-dispositivos': 'fire tv ventas dispositivos garantia',
  '/admin/analisis-dispositivos': 'equipos fire tv ventas',
  '/admin/devices': 'fire tv stock bodega dispositivos',
  '/admin/analisis-inventario': 'stock bodega capital equipos',
  '/admin/cuentas-padre': 'proveedor magis usuarios claves contrasenas creditos',
  '/admin/costo-pantalla': 'recargas compras proveedor dolar trm gastos',
  '/admin/analisis-costo-pantalla': 'recargas dolar trm gastos',
  '/admin/proyeccion-recargas': 'creditos packs comprar',
  '/admin/analisis-financiero': 'finanzas ganancias utilidad ingresos costos margen dinero plata',
  '/admin/gastos-y-metas': 'gastos fijos arriendo sueldos meta caja punto de equilibrio',
  '/admin/change-password': 'clave contrasena copias respaldo ingresos sesion',
}
const PAGINAS = paginas.map(p => ({ ...p, nombre: palabras(p.label), otras: palabras(OTROS_NOMBRES[p.to]) }))
// Sin escribir nada: a donde más se entra
export const FRECUENTES = ['/admin/planificador', '/admin/clients', '/admin/payments', '/admin/fallas', '/admin/cuentas-padre'].map(r => PAGINAS.find(p => p.to === r))
const MAX = { paginas: 4, clientes: 6, cuentas: 4, equipos: 5 }

// Cada palabra escrita debe estar: entera vale más que empezada. 0: no es.
function puntos(pedidas, suyas) {
  let total = 0
  for (const w of pedidas) {
    if (suyas.includes(w)) total += 3
    else if (suyas.some(s => s.startsWith(w))) total += 2
    else if (w.length >= 3 && suyas.some(s => sonido(s).startsWith(sonido(w)))) total += 1
    else return 0
  }
  return total
}
const mejores = (l, puntua, max, nombre) => l.map(x => ({ x, n: puntua(x) })).filter(r => r.n)
  .sort((a, b) => b.n - a.n || nombre(a.x).localeCompare(nombre(b.x), 'es', { numeric: true })).slice(0, max).map(r => r.x)

// "m12" es M12 y M012, y "m12-3" la cuenta de esa pantalla. Mientras se escribe
// "m1" también ofrece M10; con el cero o la pantalla ya se dijo cuál es
const codigo = (s) => { const m = plano(s).replace(/\s+/g, '').match(/^([a-z]{1,4})-?0*(\d+)(?:-(\d+))?$/); return m && { cuenta: `${m[1]}${m[2]}`, exacta: !!m[3] || /^[a-z]+-?0/.test(plano(s)) } }

// El serial entero, su comienzo, o un pedazo: la etiqueta suele leerse a medias.
// Con menos de 4 letras o números saldrían demasiados
const juntas = (s) => plano(s).replace(/[^a-z0-9]/g, '')
function porSerial(texto, e) {
  const q = juntas(texto), s = juntas(e.serial)
  if (q.length < 4 || !/\d/.test(q)) return 0
  return s === q ? 3 : s.startsWith(q) ? 2 : s.includes(q) ? 1 : 0
}

export function buscar(texto, { clientes = [], cuentas = [], equipos = [] } = {}) {
  const pedidas = palabras(texto)
  if (!pedidas.length) return { paginas: [], clientes: [], cuentas: [], equipos: [] }
  const pide = codigo(texto), numero = /^[\d\s+()-]+$/.test(texto) ? texto.replace(/\D/g, '') : ''
  return {
    paginas: numero || pide ? [] : mejores(PAGINAS, p => { const n = puntos(pedidas, p.nombre); return n ? n + (p.nombre.length === pedidas.length ? 15 : 10) : pedidas.some(w => w.length >= 3) ? puntos(pedidas, [...p.nombre, ...p.otras]) : 0 }, MAX.paginas, p => p.label),
    clientes: mejores(clientes, c => {
      if (numero) return c.id === numero ? 20 : numero.length >= 4 && c.telefono.includes(numero) ? 5 : 0
      if (plano(c.id) === plano(texto)) return 20
      const propio = puntos(pedidas, palabras(c.nombre))
      const n = propio ? propio + 5 : puntos(pedidas, [...palabras(c.nombre), ...c.nicks.flatMap(palabras)])
      return n && c.pantallas.length ? n + 0.5 : n // con el mismo parecido, primero quien tiene servicio
    }, MAX.clientes, c => c.nombre),
    cuentas: mejores(cuentas, c => {
      if (pide) return codigo(c.id)?.cuenta === pide.cuenta ? 10 : !pide.exacta && (codigo(c.id)?.cuenta || '').startsWith(pide.cuenta) ? 3 : 0
      return pedidas.length === 1 && plano(c.id).startsWith(pedidas[0]) && /\d|^[a-z]{1,2}$/.test(pedidas[0]) ? 2 : 0
    }, MAX.cuentas, c => c.id),
    equipos: mejores(equipos, e => porSerial(texto, e), MAX.equipos, e => e.serial),
  }
}

const enDias = (n) => (n === 0 ? 'vence hoy' : n === 1 ? 'vence mañana' : n > 0 ? `vence en ${n} días` : n === -1 ? 'venció ayer' : `venció hace ${-n} días`)
const cuantas = (n) => `${n} ${n === 1 ? 'pantalla' : 'pantallas'}`
const MESES = 'ene feb mar abr may jun jul ago sep oct nov dic'.split(' ')
const fecha = (f) => `${Number(f.slice(8, 10))} ${MESES[Number(f.slice(5, 7)) - 1]} ${f.slice(0, 4)}`
const hoyISO = () => new Date().toLocaleDateString('en-CA')
export const conGarantia = (e, hoy = hoyISO()) => !!e.garantia && e.garantia >= hoy
export function detalleEquipo(e, hoy = hoyISO()) {
  if (e.estado !== 'Vendido') return e.estado === 'En Bodega' ? 'En bodega, sin vender' : e.estado
  return [e.cliente ? `Vendido a ${e.cliente}` : 'Vendido', e.fecha && `el ${fecha(e.fecha)}`].filter(Boolean).join(' ') + (e.garantia ? ` · garantía ${conGarantia(e, hoy) ? 'hasta el' : 'vencida el'} ${fecha(e.garantia)}` : '')
}
export function detalleCliente(c) {
  if (!c.pantallas.length) return c.baja ? [`Se fue el ${fecha(c.baja.fecha)}`, c.baja.motivo].filter(Boolean).join(' · ') : 'Sin servicio'
  return [cuantas(c.pantallas.length), c.dias == null ? null : enDias(c.dias)].filter(Boolean).join(' · ')
}
export const detalleCuenta = (c) => [c.dias == null ? null : enDias(c.dias), `${c.ocupadas} en uso`, c.libres ? `${c.libres} ${c.libres === 1 ? 'libre' : 'libres'}` : 'sin cupo'].filter(Boolean).join(' · ')
// El mismo significado que en las tablas; el estado siempre va escrito también
export const tono = (dias) => (dias == null ? null : dias < 0 ? 'mal' : dias <= 7 ? 'ojo' : 'bien')
