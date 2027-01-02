import { useState, useMemo, useEffect } from 'react'
import { Package, Wallet, Boxes } from 'lucide-react'
import api from '../../config/api'
import { formatCurrency } from '../../utils/excelUtils'
import { todayStr } from '../../utils/dateUtils'
import { useEsMovil } from '../../hooks/useEsMovil'
import { EncabezadoPagina } from '../../components/ui/EncabezadoPagina'
import { FiltrosPagina } from '../../components/ui/FiltrosPagina'
import { PanelPestana, Pestanas, usePestana } from '../../components/ui/Pestanas'
import { Lectura } from '../../components/ui/LecturaAnalisis'
import { TarjetaIndicador } from '../../components/ui/TarjetaIndicador'
import { DASH_TIPOS } from './dashboard/AlAire'
import { MultiSelect } from '../../components/ui/MultiSelect'
import { DataTable } from '../../components/ui/DataTable'
import { Panel, SelectorMedida } from '../../components/ui/Panel'
import { fmtPesosCorto, fmtPct, nombreMes } from './pagos/lecturas'
import { resumenInventario } from './inventario/resumenInventario'
import { prepararInventario, filtrarInventario, opcionesFiltros, porEstado, porReferencia, porProveedor, porMes, antiguedadBodega, composicionCosto, ESTADOS, SIN_FECHA } from './inventario/analisisInventario'
import { Torta, ExistenciasPorReferencia, CapitalYGanancia, Ranking, ComprasYVentas, Antiguedad, Vacio } from './inventario/GraficasInventario'
import { alternar, alternarGrupo, filtrosIniciales } from '../../utils/filtrosGuardados'
import { sumaDe, total } from '../../utils/totales'

const SIN_FILTROS = { estados: [], referencias: [], proveedores: [], meses: [] }
const MAX_REFERENCIAS = 10
const plural = (n, uno, varios) => `${n.toLocaleString('es-CO')} ${n === 1 ? uno : varios}`
const opciones = (lista, etiqueta = (v) => v) => lista.map(v => ({ value: v, label: etiqueta(v) }))

const COLUMNAS = [
  { key: 'referencia', label: 'Referencia', render: (r) => <span className="font-medium text-brand-accent whitespace-nowrap">{r.referencia}</span> },
  { key: 'unidades', suma: true, label: 'Unidades' },
  { key: 'En Bodega', suma: true, label: 'En bodega' },
  { key: 'Vendido', suma: true, label: 'Vendidas' },
  { key: 'inversion', suma: true, barra: true, label: 'Inversión', render: (r) => formatCurrency(r.inversion) },
  { key: 'capital', suma: true, label: 'Capital bodega', render: (r) => formatCurrency(r.capital) },
  { key: 'ganancia', suma: true, barra: true, label: 'Ganancia', render: (r) => formatCurrency(r.ganancia) },
  { key: 'margenPct', label: 'Utilidad', render: (r) => fmtPct(r.margenPct, 1) },
].map((c, i) => (i === 0 ? c : { ...c, className: 'text-right', cellClassName: 'text-right tabular-nums whitespace-nowrap' }))

const PESTANAS = [
  { clave: 'resumen', texto: 'Resumen', icon: Boxes },
  { clave: 'referencias', texto: 'Por referencia', icon: Package },
  { clave: 'compras', texto: 'Compras y costo', icon: Wallet },
]

export default function AnalisisInventarioPage() {
  const [pestana, abrirPestana] = usePestana(PESTANAS)
  const [inventario, setInventario] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [filtros, setFiltros] = useState(() => filtrosIniciales('analisis-inventario', SIN_FILTROS))
  const [medida, setMedida] = useState('unidades')
  const movil = useEsMovil()

  useEffect(() => {
    api.get('/admin/inventario-equipos')
      .then(r => setInventario(prepararInventario(r.data)))
      .catch(err => setError(err.response?.data?.error || err.message))
      .finally(() => setLoading(false))
  }, [])

  const listas = useMemo(() => opcionesFiltros(inventario), [inventario])
  const filas = useMemo(() => filtrarInventario(inventario, filtros), [inventario, filtros])
  const d = useMemo(() => ({
    resumen: resumenInventario(filas),
    estados: porEstado(filas),
    referencias: porReferencia(filas),
    proveedores: porProveedor(filas),
    meses: porMes(filas, 12, filtros.meses.length ? '' : todayStr().slice(0, 7)),
    antiguedad: antiguedadBodega(filas, todayStr()),
    costo: composicionCosto(filas),
  }), [filas, filtros.meses])

  const hayFiltros = Object.values(filtros).some(v => v.length > 0)
  const cambiar = (campo) => (valor) => setFiltros(f => ({ ...f, [campo]: valor }))

  // Filtrar tocando las gráficas
  const elegir = (campo) => (v) => setFiltros(f => ({ ...f, [campo]: alternar(f[campo], v) }))
  const elegirEstado = (e) => setFiltros(f => ({ ...f, estados: alternarGrupo(f.estados, e, listas.estados, ESTADOS.map(x => x.nombre)) }))

  if (error) return <p role="alert" className="p-8 text-center text-red-600">No se pudo cargar el inventario: {error}</p>

  const { resumen: r } = d
  const top = d.referencias.slice(0, MAX_REFERENCIAS)
  const notaTop = d.referencias.length > MAX_REFERENCIAS ? ` Las ${MAX_REFERENCIAS} con más inversión; el total las incluye todas.` : ''
  const unidades = (v) => plural(v, 'unidad', 'unidades')
  const costoConPrecio = sumaDe(d.referencias, 'costoConPrecio')
  const utilidadTodas = costoConPrecio && (sumaDe(d.referencias, 'ventaConPrecio') / costoConPrecio - 1) * 100
  const conMargen = top.filter(x => x.margenPct != null).sort((a, b) => b.margenPct - a.margenPct)

  const sinDatos = !loading && filas.length === 0 && (
    <Panel titulo="Sin equipos para analizar">
      <Vacio>{hayFiltros ? 'Ningún equipo coincide con los filtros. Quita alguno para ver resultados.' : 'Agrega equipos en Inventario Equipos para ver el análisis.'}</Vacio>
    </Panel>
  )
  const listo = !loading && filas.length > 0

  return (
    <div className="dash-txt max-w-7xl mx-auto pb-12">
      <style hidden>{DASH_TIPOS}</style>
      <EncabezadoPagina titulo="Análisis de Inventario"
        pestanas={<Pestanas etiqueta="Secciones del análisis" opciones={PESTANAS} activa={pestana} onChange={abrirPestana} />}>
        <FiltrosPagina modulo="analisis-inventario" valores={filtros} vacios={SIN_FILTROS} onLimpiar={() => setFiltros(SIN_FILTROS)} onAplicar={setFiltros} nombreDe={(k, v) => (k === 'meses' && v !== SIN_FECHA ? `Comprado en ${nombreMes(v)}` : v)} columnas={4}
          estado={loading ? 'Cargando…' : hayFiltros ? <>Analizando <strong>{filas.length}</strong> de <strong>{inventario.length}</strong> registros. Tarjetas, gráficas y tabla usan este filtro.</> : <>Analizando los <strong>{inventario.length}</strong> registros del inventario.</>}>

          <MultiSelect label="Estado" placeholder="Todos los estados" options={opciones(listas.estados)} selected={filtros.estados} onChange={cambiar('estados')} />
          <MultiSelect label="Referencia" placeholder="Todas las referencias" options={opciones(listas.referencias)} selected={filtros.referencias} onChange={cambiar('referencias')} />
          <MultiSelect label="Proveedor" placeholder="Todos los proveedores" options={opciones(listas.proveedores)} selected={filtros.proveedores} onChange={cambiar('proveedores')} />
          <MultiSelect label="Mes de compra" placeholder="Todos los meses" options={opciones(listas.meses, m => (m === SIN_FECHA ? m : nombreMes(m)))} selected={filtros.meses} onChange={cambiar('meses')} />
        </FiltrosPagina>
      </EncabezadoPagina>

      <PanelPestana clave="resumen" activa={pestana}>
        {listo && (
          <Lectura titulo={r.enBodega > 0 ? `${plural(r.enBodega, 'equipo', 'equipos')} en bodega con ${formatCurrency(r.capitalBodega)} invertidos` : 'No hay equipos en bodega'}
            detalle={r.enBodega > 0 ? `Si se venden al precio sugerido dejan ${formatCurrency(r.gananciaPotencial)} de ganancia.${d.antiguedad.diasPromedio != null ? ` En promedio llevan ${plural(d.antiguedad.diasPromedio, 'día guardado', 'días guardados')}.` : ''}` : `Las ${plural(r.unidades, 'unidad', 'unidades')} de esta selección ya salieron.`}
            partes={d.estados.map(e => ({ nombre: e.nombre, color: e.color, valor: e.unidades, texto: e.unidades.toLocaleString('es-CO') }))} etiqueta="Unidades por estado" />
        )}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-5">
          <TarjetaIndicador titulo="Unidades" valor={loading ? '…' : r.unidades} detalle={plural(r.referencias, 'referencia', 'referencias')} />
          <TarjetaIndicador titulo="En bodega" valor={loading ? '…' : r.enBodega} detalle={`${r.vendidos} vendidas${r.otros > 0 ? ` · ${r.otros} en otro estado` : ''}`} />
          <TarjetaIndicador titulo="Inversión total" valor={loading ? '…' : formatCurrency(r.inversion)} detalle="Costo total COP" />
          <TarjetaIndicador titulo="Capital en bodega" valor={loading ? '…' : formatCurrency(r.capitalBodega)} detalle={r.inversion > 0 ? `${fmtPct((r.capitalBodega / r.inversion) * 100)} de la inversión` : 'Sin inversión registrada'} />
          <TarjetaIndicador titulo="Ganancia potencial" valor={loading ? '…' : formatCurrency(r.gananciaPotencial)} detalle="Si se vende lo de bodega a precio sugerido" />
          <TarjetaIndicador titulo="Tiempo en bodega" valor={loading ? '…' : d.antiguedad.diasPromedio != null ? plural(d.antiguedad.diasPromedio, 'día', 'días') : '—'} detalle="Promedio desde la compra, sin vender" />
          <TarjetaIndicador titulo="Ganancia realizada" valor={loading ? '…' : formatCurrency(r.gananciaRealizada)} detalle={r.unidadesConVenta > 0 ? `${plural(r.unidadesConVenta, 'venta', 'ventas')} a precio real` : 'Aún sin ventas asociadas'} tono={r.gananciaRealizada < 0 ? 'alerta' : undefined} />
          <TarjetaIndicador titulo="Margen realizado" valor={loading ? '…' : fmtPct(r.margenRealizado, 1)} detalle={r.margenRealizado != null ? `Sobre ${formatCurrency(r.ingresosRealizados)} vendidos` : 'Se calcula con ventas asociadas'} />
        </div>
        {sinDatos}
        {listo && (
          <div className="grid gap-5 lg:grid-cols-2">
            <Panel filtra="un estado" titulo="¿En qué estado está el inventario?" totales={medida === 'unidades' ? total(r.unidades, unidades) : total(r.inversion, formatCurrency)} detalle={medida === 'unidades' ? 'Unidades por estado' : 'Inversión COP por estado'}
              accion={<SelectorMedida opciones={[['unidades', 'Unidades'], ['inversion', 'Inversión']]} valor={medida} onChange={setMedida} />}>
              <Torta movil={movil} onElegir={elegirEstado} datos={d.estados.map(e => ({ ...e, valor: e[medida] }))}
                formato={medida === 'unidades' ? (v) => plural(v, 'unidad', 'unidades') : formatCurrency}
                centro={medida === 'unidades' ? { valor: r.unidades.toLocaleString('es-CO'), texto: 'unidades' } : { valor: fmtPesosCorto(r.inversion), texto: 'invertidos' }} />
            </Panel>
            <Panel titulo="¿Cuánto lleva guardado?" totales={total(r.capitalBodega, formatCurrency)} detalle="Capital en bodega según los días desde la compra">
              {d.antiguedad.hay ? <Antiguedad tramos={d.antiguedad.tramos} /> : <Vacio>No hay equipos en bodega con los filtros actuales.</Vacio>}
            </Panel>
          </div>
        )}
      </PanelPestana>

      <PanelPestana clave="referencias" activa={pestana}>
        {sinDatos}
        {listo && (
          <div className="grid gap-5 lg:grid-cols-2">
            <Panel filtra="una barra" titulo="Existencias por referencia" totales={total(r.unidades, unidades)} detalle={`Unidades por estado; el total va entre paréntesis.${notaTop}`}>
              <ExistenciasPorReferencia datos={top} movil={movil} onElegir={elegir('referencias')} />
            </Panel>
            <Panel filtra="una barra" titulo="Capital y ganancia por referencia" totales={[...total(r.capitalBodega, formatCurrency, 'Capital'), ...total(r.gananciaPotencial, formatCurrency, 'Ganancia')]} detalle={`Solo equipos en bodega, en pesos.${notaTop}`}>
              <CapitalYGanancia datos={top} movil={movil} onElegir={elegir('referencias')} />
            </Panel>
            <Panel filtra="una barra" className="lg:col-span-2" titulo="¿Qué referencia deja más utilidad?" totales={total(utilidadTodas, (v) => fmtPct(v, 1), 'Entre todas')} detalle={`Ganancia sobre el costo, a precio sugerido.${notaTop}`}>
              <Ranking onElegir={elegir('referencias')} datos={conMargen} campo="referencia" valor="margenPct" formato={(v) => fmtPct(v, 1)} eje={(v) => fmtPct(v)} color="#16a34a" movil={movil}
                detalle={(x) => [`Utilidad: ${fmtPct(x.margenPct, 1)}`, plural(x.unidades, 'unidad', 'unidades')]} vacio="Ningún equipo filtrado tiene costo y precio sugerido." />
            </Panel>
            <Panel className="lg:col-span-2" titulo="Detalle por referencia" detalle="Todas las referencias del filtro. Capital y ganancia son de lo que sigue en bodega.">
              <DataTable columns={COLUMNAS} data={d.referencias.map(x => ({ ...x, id: x.referencia }))} defaultSortKey="inversion" defaultSortDir="desc" />
            </Panel>
          </div>
        )}
      </PanelPestana>

      <PanelPestana clave="compras" activa={pestana}>
        {sinDatos}
        {listo && (
          <div className="grid gap-5 lg:grid-cols-2">
            <Panel titulo="¿De qué se compone el costo?" totales={total(sumaDe(d.costo.partes, 'valor'), formatCurrency)} detalle={d.costo.equipos > 0 ? `${plural(d.costo.equipos, 'unidad importada', 'unidades importadas')} con costo en USD y TRM, en pesos` : 'Equipos importados'}>
              {d.costo.partes.length > 0
                ? <Torta movil={movil} datos={d.costo.partes} formato={formatCurrency} centro={{ valor: fmtPesosCorto(d.costo.partes.reduce((s, p) => s + p.valor, 0)), texto: 'costo total' }} />
                : <Vacio>Ningún equipo filtrado tiene costo en USD y TRM registrados.</Vacio>}
            </Panel>
            <Panel filtra="un proveedor" titulo="Inversión por proveedor" totales={total(r.inversion, formatCurrency)} detalle="Costo total en pesos">
              <Ranking onElegir={elegir('proveedores')} datos={d.proveedores.slice(0, MAX_REFERENCIAS)} campo="proveedor" valor="inversion" formato={fmtPesosCorto} color="#c2500a" movil={movil}
                detalle={(x) => [formatCurrency(x.inversion), plural(x.unidades, 'unidad', 'unidades')]} vacio="Sin proveedores." />
            </Panel>
            <Panel filtra="una barra de compras" className="lg:col-span-2" titulo="Compras y ventas por mes" totales={[...total(sumaDe(d.meses, 'compradas'), unidades, 'Compradas'), ...total(sumaDe(d.meses, 'vendidas'), unidades, 'Vendidas')]} detalle="Unidades. Ventas asociadas por la serie del equipo; máximo los últimos 12 meses">
              <ComprasYVentas datos={d.meses} onElegir={elegir('meses')} />
            </Panel>
          </div>
        )}
      </PanelPestana>
    </div>
  )
}
