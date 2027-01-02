import { Fragment, useEffect, useMemo, useState } from 'react'
import { X, UserCheck, Search, FileSpreadsheet, Loader2, ChevronDown, ChevronRight, Receipt } from 'lucide-react'
import api from '../../../config/api'
import { formatCurrency, formatDate } from '../../../utils/excelUtils'
import { descargarExcel } from '../../../utils/descargarExcel'
import { useUi } from '../../../context/UiContext'
import { Badge } from '../../../components/ui/Badge'
import { cn } from '../../../utils/cn'
import { usePorPartes } from '../../../hooks/usePorPartes'
import { VerMas } from '../../../components/ui/VerMas'
import { SelectorMedida } from '../../../components/ui/Panel'
import { LINEAS } from '../../../config/lineas'

// Variante visual del badge según el tipo de pago de la venta.
function tipoPagoBadgeVariant(tipoPago) {
  const t = (tipoPago || '').toLowerCase()
  if (t.includes('activacion')) return 'orange'
  if (t.includes('renovacion')) return 'info'
  if (t.includes('cortesia')) return 'success'
  return 'neutral'
}

// Panel de detalle del ARPU: lista el ingreso histórico acumulado por cliente
// (a partir de las ventas registradas) y permite exportarlo a Excel con los
// formatos y colores corporativos de la app.
export function IngresoPorClientePanel({ onClose, lineaInicial = 'todas' }) {
  const [linea, setLinea] = useState(lineaInicial)
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [search, setSearch] = useState('')
  const { showToast } = useUi()
  const [exporting, setExporting] = useState(false)
  const [expandedId, setExpandedId] = useState(null)
  const [detalles, setDetalles] = useState({})

  useEffect(() => {
    let vigente = true // al cambiar rápido de línea, solo cuenta la última
    setExpandedId(null)
    setDetalles({})
    api.get('/admin/dashboard-bi/ingresos-por-cliente', { params: { linea } })
      .then(r => { if (vigente) { setData(r.data); setError(null) } })
      .catch(e => { if (vigente) setError(e.response?.data?.error || e.message) })
    return () => { vigente = false }
  }, [linea])

  const clientesFiltrados = useMemo(() => {
    if (!data) return []
    const q = search.trim().toLowerCase()
    if (!q) return data.clientes
    return data.clientes.filter(c =>
      c.cliente.toLowerCase().includes(q) ||
      c.customerId.toLowerCase().includes(q) ||
      (c.nickname || '').toLowerCase().includes(q)
    )
  }, [data, search])
  const partes = usePorPartes(clientesFiltrados)

  const toggleExpand = (customerId) => {
    if (expandedId === customerId) {
      setExpandedId(null)
      return
    }
    setExpandedId(customerId)
    if (!detalles[customerId]) {
      setDetalles(prev => ({ ...prev, [customerId]: { loading: true, error: null, ventas: null } }))
      api.get(`/admin/dashboard-bi/ingresos-por-cliente/${encodeURIComponent(customerId)}`, { params: { linea } })
        .then(r => setDetalles(prev => ({ ...prev, [customerId]: { loading: false, error: null, ventas: r.data.ventas } })))
        .catch(e => setDetalles(prev => ({ ...prev, [customerId]: { loading: false, error: e.response?.data?.error || e.message, ventas: null } })))
    }
  }

  const handleExport = async () => {
    setExporting(true)
    try {
      await descargarExcel('/admin/dashboard-bi/ingresos-por-cliente/export', 'IngresoPorCliente', { params: { linea, q: search.trim() || undefined } })
    } catch (e) {
      showToast(e.message, 'error')
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 backdrop-blur-sm overflow-y-auto py-4 md:py-8">
      <div className="ventana bg-white rounded-2xl shadow-2xl w-full max-w-4xl mx-4">
        <div className="ventana-cabecera bg-gradient-to-r from-orange-500 to-orange-600 rounded-t-2xl px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-white/20 rounded-lg p-2.5"><UserCheck size={22} className="text-white" /></div>
            <div>
              <h2 className="text-xl font-bold text-white">ARPU · Ingreso por cliente</h2>
              <p className="text-white/80 text-sm">
                {data ? `${data.numClientes} clientes · ingreso total ${formatCurrency(data.totalIngresos)} · ARPU ${formatCurrency(data.arpu)}` : 'Cargando…'}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="text-white hover:bg-white/20 rounded-lg p-2 transition-colors">
            <X size={20} />
          </button>
        </div>

        {error ? (
          <div className="px-6 py-16 text-center text-red-500">{error}</div>
        ) : !data ? (
          <div className="px-6 py-16 text-center text-gray-400">Cargando ingresos por cliente…</div>
        ) : (
          <>
            <div className="px-6 py-3 border-b border-gray-100 flex flex-wrap items-center gap-3">
              <SelectorMedida etiqueta="Línea de negocio" opciones={LINEAS} valor={linea} onChange={setLinea} />
              <div className="relative w-full max-w-md">
                <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  placeholder="Buscar por cliente, nickname o ID…"
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 border border-orange-200 rounded-xl bg-white shadow-sm focus:ring-2 focus:ring-orange-400 focus:border-orange-400 outline-none transition text-sm"
                />
              </div>
            </div>

            {clientesFiltrados.length === 0 ? (
              <div className="px-6 py-16 text-center text-gray-400">
                <UserCheck size={36} className="mx-auto mb-3 opacity-30" />
                <p className="text-sm">No se encontraron clientes para esa búsqueda.</p>
              </div>
            ) : (
              <div className="md:max-h-[50dvh] overflow-y-auto">
                <table className="tabla w-full text-sm">
                  <thead className="bg-gray-50 sticky top-0 z-10">
                    <tr className="text-left text-[11px] uppercase tracking-wide text-gray-500">
                      <th className="px-4 py-2.5 w-6"></th>
                      <th className="px-4 py-2.5">Cliente</th>
                      <th className="px-4 py-2.5 text-center"># Ventas</th>
                      <th className="px-4 py-2.5 text-right">Ingreso total</th>
                      <th className="px-4 py-2.5 text-right">% del total</th>
                      <th className="px-4 py-2.5 text-right">Ticket prom.</th>
                      <th className="px-4 py-2.5">Última compra</th>
                    </tr>
                  </thead>
                  <tbody>
                    {partes.filas.map(c => {
                      const isOpen = expandedId === c.customerId
                      const detalle = detalles[c.customerId]
                      return (
                        <Fragment key={c.customerId}>
                          <tr
                            onClick={() => toggleExpand(c.customerId)}
                            className={cn(
                              'border-b border-gray-100 hover:bg-orange-50/60 transition-colors cursor-pointer',
                              isOpen && 'bg-orange-50/60'
                            )}
                          >
                            <td className="px-4 py-2.5 text-gray-400">
                              {isOpen ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                            </td>
                            <td className="px-4 py-2.5">
                              <p className="font-medium text-gray-800">{c.cliente}</p>
                              <p className="text-xs text-gray-400 font-mono">{c.customerId}</p>
                            </td>
                            <td className="px-4 py-2.5 text-center text-gray-600">{c.numVentas}</td>
                            <td className="px-4 py-2.5 text-right font-semibold text-orange-700">{formatCurrency(c.totalIngresos)}</td>
                            <td className="px-4 py-2.5 text-right text-gray-600">{c.pctTotal.toFixed(2)}%</td>
                            <td className="px-4 py-2.5 text-right text-gray-600">{formatCurrency(c.ticketPromedio)}</td>
                            <td className="px-4 py-2.5 text-gray-600">{c.ultimaCompra ? formatDate(c.ultimaCompra) : '—'}</td>
                          </tr>
                          {isOpen && (
                            <tr className="bg-orange-50/30">
                              <td colSpan={7} className="px-4 py-3 border-b border-orange-100">
                                {detalle?.loading ? (
                                  <div className="flex items-center gap-2 text-sm text-gray-400 py-2">
                                    <Loader2 size={14} className="animate-spin" /> Cargando ventas de {c.cliente}…
                                  </div>
                                ) : detalle?.error ? (
                                  <p className="text-sm text-red-500 py-2">{detalle.error}</p>
                                ) : !detalle?.ventas?.length ? (
                                  <p className="text-sm text-gray-400 py-2">Sin ventas registradas para este cliente.</p>
                                ) : (
                                  <div className="overflow-x-auto">
                                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2 flex items-center gap-1.5">
                                      <Receipt size={13} /> Detalle de ventas — {c.cliente}
                                    </p>
                                    <table className="tabla w-full text-xs bg-white rounded-lg overflow-hidden shadow-sm">
                                      <thead>
                                        <tr className="text-left text-[10px] uppercase tracking-wide text-gray-400 border-b border-gray-100">
                                          <th className="px-3 py-2">Fecha</th>
                                          <th className="px-3 py-2">Tipo de pago</th>
                                          <th className="px-3 py-2">Plan o equipo</th>
                                          <th className="px-3 py-2">Cuenta / Pantalla</th>
                                          <th className="px-3 py-2">Nickname</th>
                                          <th className="px-3 py-2">Medio de pago</th>
                                          <th className="px-3 py-2 text-right">Valor</th>
                                        </tr>
                                      </thead>
                                      <tbody>
                                        {detalle.ventas.map(v => (
                                          <tr key={v.idVM} className="border-b border-gray-50 last:border-0">
                                            <td className="px-3 py-2 text-gray-600">{v.fecha ? formatDate(v.fecha) : '—'}</td>
                                            <td className="px-3 py-2">
                                              <Badge variant={tipoPagoBadgeVariant(v.tipoPago)}>{v.tipoPago || '—'}</Badge>
                                            </td>
                                            <td className="px-3 py-2 text-gray-600">{v.tipoPlan || '—'}</td>
                                            <td className="px-3 py-2 text-gray-600">{v.cuenta || '—'}</td>
                                            <td className="px-3 py-2 text-gray-600">{v.nickname || '—'}</td>
                                            <td className="px-3 py-2 text-gray-600">{v.medioPago || '—'}</td>
                                            <td className="px-3 py-2 text-right font-semibold text-orange-700">{formatCurrency(v.precioVenta)}</td>
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                  </div>
                                )}
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      )
                    })}
                  </tbody>
                </table>
                <VerMas {...partes} />
              </div>
            )}
          </>
        )}

        <div className="px-6 py-3 border-t border-gray-100 flex items-center justify-between gap-3">
          <p className="text-xs text-gray-400">
            Ordenado por ingreso histórico total · {clientesFiltrados.length} de {data?.numClientes ?? 0} clientes mostrados
          </p>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handleExport}
              disabled={!data || exporting || clientesFiltrados.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand-primary hover:bg-brand-dark text-white text-xs font-semibold shadow-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {exporting ? <Loader2 size={13} className="animate-spin" /> : <FileSpreadsheet size={13} />}
              {exporting ? 'Generando…' : 'Exportar a Excel'}
            </button>
            <button onClick={onClose} className="px-4 py-2 rounded-lg border border-gray-300 text-gray-600 hover:bg-gray-50 text-sm font-medium transition-colors">
              Cerrar
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
