// Quién vio claves, cuándo y desde dónde. Datos: GET /admin/planificador/credenciales/accesos
import { useEffect, useMemo, useState } from 'react'
import { Loader2 } from 'lucide-react'
import api from '../../../config/api'
import { Button } from '../../../components/ui/Button'
import { DataTable } from '../../../components/ui/DataTable'
import { MultiSelect } from '../../../components/ui/MultiSelect'
import { Panel } from '../../../components/ui/Panel'
import { fechaHora, filtrarAccesos, nombreMotivo, resumenIds } from './accesos'
import { GuardarFiltros } from '../../../components/ui/GuardarFiltros'
import { filtrosIniciales } from '../../../utils/filtrosGuardados'

const LIMITE = 500
const COLUMNAS = [
  { key: 'createdAt', label: 'Fecha y hora', cellClassName: 'whitespace-nowrap tabular-nums', render: (a) => fechaHora(a.createdAt) },
  { key: 'usuarioEmail', label: 'Usuario', render: (a) => a.usuarioEmail || 'Sin identificar' },
  { key: 'motivo', label: 'Qué hizo', sortValue: (a) => nombreMotivo(a.motivo), render: (a) => <span className="block min-w-[11rem]">{nombreMotivo(a.motivo)}</span> },
  { key: 'cantidad', label: 'Claves', className: 'text-right', cellClassName: 'text-right tabular-nums' },
  { key: 'idPantallas', label: 'Cuentas o pantallas', sortable: false, render: (a) => <span className="block min-w-[9rem]" title={a.idPantallas.slice(0, 60).join(', ')}>{resumenIds(a.idPantallas, a.cantidad)}</span> },
  { key: 'ip', label: 'IP', cellClassName: 'whitespace-nowrap text-slate-500', render: (a) => a.ip || '—' },
]

const FILTROS_VACIOS = { motivos: [] }

export function AccesosPanel() {
  const [abierto, setAbierto] = useState(false)
  const [accesos, setAccesos] = useState(null)
  const [error, setError] = useState(null)
  const [motivos, setMotivos] = useState(() => filtrosIniciales('accesos-claves', FILTROS_VACIOS).motivos)
  const [texto, setTexto] = useState('')

  const cargar = () => {
    setError(null); setAccesos(null)
    api.get('/admin/planificador/credenciales/accesos', { params: { limit: LIMITE } })
      .then(r => setAccesos(r.data.accesos))
      .catch(e => setError(e.response?.data?.error || 'No se pudo cargar el registro.'))
  }
  useEffect(() => { if (abierto) cargar() }, [abierto])

  const opciones = useMemo(() => [...new Set((accesos || []).map(a => nombreMotivo(a.motivo)))].sort((a, b) => a.localeCompare(b, 'es')).map(m => ({ value: m, label: m })), [accesos])
  const filas = useMemo(() => filtrarAccesos(accesos || [], { motivos, texto }), [accesos, motivos, texto])

  return (
    <Panel titulo="Quién vio las claves" detalle="Cada vez que alguien ve o descarga claves queda registrado aquí"
      accion={<div className="flex gap-2">
        {abierto && <Button size="sm" variant="secondary" onClick={cargar}>Actualizar</Button>}
        <Button size="sm" variant="secondary" aria-expanded={abierto} onClick={() => setAbierto(a => !a)}>{abierto ? 'Ocultar' : 'Ver registro'}</Button>
      </div>}>
      {abierto && (error
        ? <p role="alert" className="text-sm text-red-600">{error}</p>
        : !accesos ? <div className="py-8 flex justify-center text-slate-400"><Loader2 className="animate-spin" /></div>
        : (<>
          <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] mb-3 max-w-3xl items-end">
            <input type="search" value={texto} onChange={e => setTexto(e.target.value)} placeholder="Buscar usuario o cuenta" aria-label="Buscar usuario o cuenta"
              className="w-full px-3 py-2 border border-ui-border rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand-light" />
            <MultiSelect options={opciones} selected={motivos} onChange={setMotivos} placeholder="Todas las acciones" />
            <GuardarFiltros modulo="accesos-claves" valores={{ motivos }} vacios={FILTROS_VACIOS} />
          </div>
          <DataTable columns={COLUMNAS} data={filas} maxHeight="24rem" emptyMessage={accesos.length ? 'Ningún acceso coincide con la búsqueda' : 'Todavía nadie ha visto claves'} />
          {accesos.length >= LIMITE && <p className="mt-2 text-xs text-slate-500">Se muestran los {LIMITE} accesos más recientes.</p>}
        </>))}
    </Panel>
  )
}
