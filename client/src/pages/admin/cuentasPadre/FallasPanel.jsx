// Historial de fallas por cuenta padre: cuáles siguen fallando y cuáles dan
// más problemas. Datos: GET /admin/fallas-cuenta.
import { useState } from 'react'
import { Check, Pencil, Plus, Trash2 } from 'lucide-react'
import api from '../../../config/api'
import { useUi } from '../../../context/UiContext'
import { cn } from '../../../utils/cn'
import { formatDate } from '../../../utils/excelUtils'
import { todayStr } from '../../../utils/dateUtils'
import { Button } from '../../../components/ui/Button'
import { DataTable } from '../../../components/ui/DataTable'
import { Panel, SelectorMedida } from '../../../components/ui/Panel'

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`
const derecha = { className: 'text-right', cellClassName: 'text-right tabular-nums whitespace-nowrap' }

export function FallasPanel({ datos, onRegistrar, onEditar, onCambio }) {
  const { showToast } = useUi()
  const [vista, setVista] = useState('cuentas')
  const { fallas, porCuenta, ventana, muchas } = datos
  const abiertas = fallas.filter(f => !f.solucionada)
  const afectadas = abiertas.reduce((s, f) => s + f.pantallas, 0)
  const problematicas = porCuenta.filter(c => c.problematica)

  const hacer = async (accion, exito) => {
    try { await accion(); showToast(exito, 'success'); onCambio() }
    catch (e) { showToast(e.response?.data?.error || 'No se pudo guardar el cambio.', 'error') }
  }
  const solucionar = (f) => hacer(() => api.put(`/admin/fallas-cuenta/${f.id}`, { solucionada: todayStr() }), `${f.cuentaId} quedó solucionada.`)
  const borrar = (f) => { if (confirm(`¿Borrar la falla de ${f.cuentaId} del ${formatDate(f.fecha)}?`)) hacer(() => api.delete(`/admin/fallas-cuenta/${f.id}`), 'Falla borrada.') }

  const columnasCuentas = [
    { key: 'cuentaId', label: 'Cuenta', render: (c) => <span className="font-semibold whitespace-nowrap">{c.cuentaId}{c.problematica && <span className="ml-2 text-[11px] px-2 py-0.5 rounded-full bg-red-100 text-red-800">Da problemas</span>}</span> },
    { key: 'recientes', label: `Últimos ${ventana} días`, ...derecha },
    { key: 'total', label: 'En total', ...derecha },
    { key: 'abiertas', label: 'Sin arreglar', ...derecha },
    { key: 'diasEnResolver', label: 'Días en arreglarse', ...derecha, render: (c) => (c.diasEnResolver == null ? '—' : String(c.diasEnResolver).replace('.', ',')) },
    { key: 'tipoFrecuente', label: 'Lo más común', cellClassName: 'whitespace-nowrap' },
    { key: 'pantallas', label: 'Pantallas hoy', ...derecha },
    { key: 'ultima', label: 'Última falla', cellClassName: 'whitespace-nowrap', render: (c) => formatDate(c.ultima) },
  ]
  const columnasFallas = [
    { key: 'fecha', label: 'Fecha', cellClassName: 'whitespace-nowrap', render: (f) => formatDate(f.fecha) },
    { key: 'cuentaId', label: 'Cuenta', cellClassName: 'font-semibold whitespace-nowrap' },
    { key: 'tipo', label: 'Qué pasó', render: (f) => <><span className="whitespace-nowrap">{f.tipo}</span>{f.detalle && <span className="block text-xs text-slate-500 min-w-[10rem]">{f.detalle}</span>}</> },
    { key: 'pantallas', label: 'Pantallas afectadas', ...derecha },
    { key: 'solucionada', label: 'Estado', cellClassName: 'whitespace-nowrap', render: (f) => (f.solucionada
      ? <span className="text-emerald-800">Arreglada el {formatDate(f.solucionada)}</span>
      : <span className="font-semibold text-red-700">Sin arreglar</span>) },
    { key: 'actions', label: 'Acciones', render: (f) => (
      <div className="flex gap-0.5">
        {!f.solucionada && <button type="button" onClick={() => solucionar(f)} title="Ya se arregló" aria-label={`Marcar como arreglada la falla de ${f.cuentaId}`} className="p-2 rounded-lg text-emerald-700 hover:bg-emerald-50"><Check size={15} /></button>}
        <button type="button" onClick={() => onEditar(f)} title="Editar" aria-label={`Editar la falla de ${f.cuentaId}`} className="p-2 rounded-lg text-indigo-600 hover:bg-indigo-50"><Pencil size={15} /></button>
        <button type="button" onClick={() => borrar(f)} title="Borrar" aria-label={`Borrar la falla de ${f.cuentaId}`} className="p-2 rounded-lg text-red-500 hover:bg-red-50"><Trash2 size={15} /></button>
      </div>
    ) },
  ]

  return (
    <Panel titulo="Fallas por cuenta" detalle="Para saber qué cuentas dan más problemas y cuáles conviene cambiar"
      accion={<div className="flex flex-wrap items-center gap-2">
        {fallas.length > 0 && <SelectorMedida opciones={[['cuentas', 'Por cuenta'], ['historial', 'Historial']]} valor={vista} onChange={setVista} />}
        <Button size="sm" onClick={onRegistrar}><Plus size={15} /> Registrar falla</Button>
      </div>}>
      {fallas.length === 0
        ? <p className="py-6 text-center text-sm text-slate-500">Aún no hay fallas registradas. Anota cada una cuando un cliente te avise que no tiene servicio.</p>
        : (
          <>
            <p className={cn('mb-3 text-sm', abiertas.length ? 'text-red-800' : 'text-slate-700')}>
              {abiertas.length
                ? <><strong>{plural(abiertas.length, 'falla sin arreglar', 'fallas sin arreglar')}</strong>{afectadas > 0 && `, con ${plural(afectadas, 'pantalla afectada', 'pantallas afectadas')}`}. </>
                : 'Todas las fallas están arregladas. '}
              {problematicas.length > 0 && <span className="text-slate-700">Con {muchas} o más fallas en {ventana} días: <strong>{problematicas.map(c => c.cuentaId).join(', ')}</strong>.</span>}
            </p>
            {vista === 'cuentas'
              ? <DataTable key="c" columns={columnasCuentas} data={porCuenta.map(c => ({ ...c, id: c.cuentaId }))} maxHeight="22rem" />
              : <DataTable key="h" columns={columnasFallas} data={fallas} maxHeight="22rem" />}
          </>
        )}
    </Panel>
  )
}
