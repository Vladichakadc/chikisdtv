// Barra de filtros del Análisis de Pagos. Dos grupos:
//  · Período (qué meses muestran las gráficas): últimos 12 meses, todo el
//    historial o personalizado por años y meses.
//  · Línea de negocio: licencias, equipos o las dos.
//  · Variables (aplican a todo): medio de pago, tipo de pago, plan y tipo de
//    cliente.
// Las gráficas también filtran al tocar una barra (medio, plan o mes).
import { FiltrosPagina } from '../../../components/ui/FiltrosPagina'
import { MultiSelect } from '../../../components/ui/MultiSelect'
import { SelectorMedida } from '../../../components/ui/Panel'
import { LINEAS } from '../../../config/lineas'
import { NOMBRE_TIPO } from './lecturas'

export const MESES_LARGOS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']
export const FILTROS_VACIOS = { linea: 'todas', periodo: '12m', anios: [], meses: [], medios: [], tipos: [], planes: [], clientes: [] }
export const alternar = (lista, v) => (lista.includes(v) ? lista.filter(x => x !== v) : [...lista, v])

export function filtrosActivos(f) {
  return f.linea !== 'todas' || f.periodo !== '12m' || [f.anios, f.meses, f.medios, f.tipos, f.planes, f.clientes].some(l => l.length > 0)
}

export function aParametros(f) {
  const p = {}
  if (f.linea !== 'todas') p.linea = f.linea
  if (f.periodo !== '12m') p.periodo = f.periodo
  if (f.periodo === 'personalizado') {
    if (f.anios.length) p.anios = f.anios.join(',')
    if (f.meses.length) p.meses = f.meses.join(',')
  }
  if (f.medios.length) p.medios = f.medios.join(',')
  if (f.tipos.length) p.tipos = f.tipos.join(',')
  if (f.planes.length) p.planes = f.planes.join(',')
  if (f.clientes.length) p.clientes = f.clientes.join(',')
  return p
}

// Texto corto del período elegido (para los títulos de las gráficas)
export function textoPeriodo(f, doceMeses) {
  if (f.periodo === 'todo') return 'todo el historial'
  if (f.periodo === 'personalizado') {
    const anios = f.anios.length ? [...f.anios].sort().join(', ') : 'todos los años'
    const meses = f.meses.length ? [...f.meses].sort((a, b) => a - b).map(m => MESES_LARGOS[m - 1].slice(0, 3).toLowerCase()).join(', ') : null
    return meses ? `${anios} · ${meses}` : anios
  }
  return doceMeses || 'últimos 12 meses'
}

// Elegir un año o un mes cambia el período a "personalizado"; al quitarlos vuelve a los 12 meses
export function conPeriodo(f, cambios) {
  const n = { ...f, ...cambios }
  return { ...n, periodo: n.anios.length || n.meses.length ? 'personalizado' : n.periodo === 'todo' ? 'todo' : '12m' }
}

// Al cambiar de línea, un plan o un tipo de pago que esa línea no tiene dejaría todo vacío
export const conLinea = (f, linea) => ({ ...f, linea, tipos: [], planes: [] })

export function FiltrosPagos({ filtros, opciones, onCambio, cargando, error, estado }) {
  const op = (v) => ({ value: v, label: v })
  const set = (k) => (v) => onCambio({ ...filtros, [k]: v })
  return (
    <FiltrosPagina modulo="analisis-pagos" valores={filtros} vacios={FILTROS_VACIOS} onLimpiar={() => onCambio(FILTROS_VACIOS)} onAplicar={(f) => onCambio(conPeriodo(f, {}))} nombreDe={(k, v) => (k === 'meses' ? MESES_LARGOS[v - 1] : k === 'tipos' ? NOMBRE_TIPO[v] || v : v)} columnas={6} estado={estado} cargando={cargando} error={error}
      antes={<div className="flex max-w-full flex-wrap gap-2"><SelectorMedida etiqueta="Línea de negocio" opciones={LINEAS} valor={filtros.linea} onChange={(l) => onCambio(conLinea(filtros, l))} />
        <SelectorMedida etiqueta="Período" opciones={[['12m', 'Últimos 12 meses'], ['todo', 'Todo el historial']]} valor={filtros.periodo} onChange={(p) => onCambio({ ...filtros, periodo: p, anios: [], meses: [] })} /></div>}>
      <MultiSelect label="Año" selected={filtros.anios} onChange={(v) => onCambio(conPeriodo(filtros, { anios: v }))} options={opciones.anios.map(op)} />
      <MultiSelect label="Mes" selected={filtros.meses.map(String)} onChange={(v) => onCambio(conPeriodo(filtros, { meses: v.map(Number) }))} options={MESES_LARGOS.map((m, i) => ({ value: String(i + 1), label: m }))} />
      <MultiSelect label="Medio de pago" selected={filtros.medios} onChange={set('medios')} options={opciones.medios.map(op)} />
      {/* Un equipo no tiene plan ni tipo de pago */}
      {filtros.linea !== 'equipos' && <MultiSelect label="Tipo de pago" selected={filtros.tipos} onChange={set('tipos')} options={opciones.tipos.map(t => ({ value: t, label: NOMBRE_TIPO[t] || t }))} />}
      {filtros.linea !== 'equipos' && <MultiSelect label="Plan" selected={filtros.planes} onChange={set('planes')} options={opciones.planes.map(op)} />}
      <MultiSelect label="Tipo de cliente" selected={filtros.clientes} onChange={set('clientes')} options={opciones.clientes.map(op)} />
    </FiltrosPagina>
  )
}
