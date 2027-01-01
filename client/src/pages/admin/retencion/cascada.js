// Cascada de clientes (GET /admin/dashboard-bi/movimiento-clientes)
import { nombreMes } from '../pagos/lecturas'

export const PERIODOS = [['mes', 'Este mes'], ['cerrado', 'Mes pasado'], ['tres', '3 meses'], ['doce', '12 meses']]
const TRAMO = { mes: [-1], cerrado: [-2, -1], tres: [-3], doce: [-12] }
const clientes = (n) => `${n.toLocaleString('es-CO')} ${n === 1 ? 'cliente' : 'clientes'}`

// De los meses del período a los cinco escalones; null si no hay nada que mostrar
export function escalones(meses, periodo) {
  const l = (meses || []).slice(...TRAMO[periodo])
  if (!l.length) return null
  const suma = (k) => l.reduce((s, m) => s + m[k], 0), inicial = l[0].inicial, llegan = suma('llegan'), vuelven = suma('vuelven'), seVan = suma('seVan'), final = l.at(-1).final
  const a = inicial + llegan, b = a + vuelven
  return {
    desde: l[0].mes, hasta: l.at(-1).mes, parcial: l.at(-1).parcial, porRenovar: l.at(-1).porRenovar || 0, inicial, llegan, vuelven, seVan, final,
    pasos: [
      { nombre: 'Al empezar', efecto: inicial, total: true, tramo: [0, inicial] }, { nombre: 'Llegaron', efecto: llegan, tramo: [inicial, a] },
      { nombre: 'Volvieron', efecto: vuelven, tramo: [a, b] }, { nombre: 'Se fueron', efecto: 0 - seVan, tramo: [final, b] }, { nombre: 'Al final', efecto: final, total: true, tramo: [0, final] },
    ],
  }
}

export function lecturaCascada(e) {
  const d = e.final - e.inicial, cuando = e.desde === e.hasta ? `en ${nombreMes(e.hasta)}` : `entre ${nombreMes(e.desde, { corto: true })} y ${nombreMes(e.hasta, { corto: true })}`, entran = e.llegan + e.vuelven
  const titulo = d ? `${d > 0 ? 'Ganaste' : 'Perdiste'} ${clientes(Math.abs(d))}` : 'Terminas con los mismos clientes'
  return {
    titulo: `${titulo} ${cuando}${e.parcial ? ', hasta hoy' : ''}`,
    detalle: `Entraron ${entran}${e.vuelven ? `, ${e.vuelven === 1 ? 'uno de ellos ya había sido cliente' : `${e.vuelven} de ellos ya habían sido clientes`}` : ''}, y se ${e.seVan === 1 ? 'fue 1' : `fueron ${e.seVan}`}.${e.parcial && e.porRenovar ? ` A ${clientes(e.porRenovar)} todavía ${e.porRenovar === 1 ? 'le' : 'les'} toca renovar este mes.` : ''}`,
  }
}
