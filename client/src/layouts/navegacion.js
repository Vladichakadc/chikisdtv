import {
  LayoutDashboard, Users, Package, FileText, CreditCard, Tv, CalendarClock, UserX, KeyRound, Monitor, GitMerge,
  Landmark, Boxes, PieChart, BarChart3, LineChart, TrendingDown, TrendingUp, Coins, Target, ShieldCheck, LifeBuoy,
} from 'lucide-react'

// Menú del panel (fuente única): secciones → páginas → análisis de cada página.
// Las finanzas van primero, debajo del Dashboard (lo pidió el dueño); después, atender
// clientes, vender y abastecerse del proveedor.
// `analisis`: la página y su análisis son una sola en el menú, con dos partes arriba
// (PartesPagina.jsx). `parte` es el nombre de la primera. Cada una conserva su dirección.
export const navSections = [
  { items: [{ to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true }] },
  {
    label: 'Finanzas',
    items: [
      { to: '/admin/analisis-financiero', label: 'Análisis Financiero', icon: Landmark },
      { to: '/admin/gastos-y-metas', label: 'Gastos y Metas', icon: Target },
    ],
  },
  {
    label: 'Clientes',
    items: [
      { to: '/admin/planificador', label: 'Planificador', icon: CalendarClock },
      {
        to: '/admin/clients', label: 'Clientes', icon: Users,
        subItems: [
          { to: '/admin/analisis-clientes', label: 'Análisis Clientes', icon: PieChart },
          { to: '/admin/retencion', label: 'Análisis Retención', icon: GitMerge },
        ],
      },
      { to: '/admin/fallas', label: 'Fallas y Soporte', icon: LifeBuoy },
      { to: '/admin/subscriptions', label: 'Suscripciones', icon: FileText },
      { to: '/admin/bajas', label: 'Bajas', icon: UserX, parte: 'Bajas', analisis: { to: '/admin/analisis-bajas', label: 'Análisis de Bajas', icon: TrendingDown } },
    ],
  },
  {
    label: 'Ventas',
    items: [
      { to: '/admin/payments', label: 'Pagos', icon: CreditCard, parte: 'Pagos', analisis: { to: '/admin/analisis-pagos', label: 'Análisis de Pagos', icon: BarChart3 } },
      { to: '/admin/plans', label: 'Planes', icon: Package },
      { to: '/admin/ventas-dispositivos', label: 'Venta de Equipos', icon: Tv, parte: 'Ventas', analisis: { to: '/admin/analisis-dispositivos', label: 'Análisis Dispositivos', icon: LineChart } },
      { to: '/admin/devices', label: 'Inventario Equipos', icon: Boxes, parte: 'Equipos', analisis: { to: '/admin/analisis-inventario', label: 'Análisis Inventario', icon: BarChart3 } },
    ],
  },
  {
    label: 'Proveedor',
    items: [
      { to: '/admin/cuentas-padre', label: 'Cuentas Padre', icon: KeyRound },
      { to: '/admin/costo-pantalla', label: 'Costo Pantalla', icon: Monitor, parte: 'Recargas', analisis: { to: '/admin/analisis-costo-pantalla', label: 'Análisis Costo Pantalla', icon: Coins } },
      { to: '/admin/proyeccion-recargas', label: 'Proyección de Recargas', icon: TrendingUp },
    ],
  },
  { label: 'Ajustes', items: [{ to: '/admin/change-password', label: 'Seguridad', icon: ShieldCheck }] },
]

export const paginas = navSections.flatMap(s => s.items.flatMap(i => [i, ...(i.analisis ? [i.analisis] : []), ...(i.subItems ?? [])]))
const sinBarra = (ruta) => ruta.replace(/\/+$/, '')
// La ficha de un cliente no está en el menú: se abre desde su nombre
const FICHA = { label: 'Ficha del cliente' }
export const paginaDe = (ruta) => paginas.find(p => p.to === sinBarra(ruta)) || (/^\/admin\/clients\/[^/]+$/.test(sinBarra(ruta)) ? FICHA : undefined)
// La página (no el análisis) cuyo grupo se abre en esta ruta
export const grupoDe = (ruta) => navSections.flatMap(s => s.items).find(i => i.subItems && [i, ...i.subItems].some(p => p.to === sinBarra(ruta)))
// La página de dos partes (datos y análisis) a la que pertenece esta ruta
export const unidaDe = (ruta) => navSections.flatMap(x => x.items).find(i => i.analisis && [i.to, i.analisis.to].includes(sinBarra(ruta)))
