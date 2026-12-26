// Resumen de fallas dentro de Cuentas Padre, con acceso a la página completa
import { Link } from 'react-router-dom'
import { ArrowRight, Plus } from 'lucide-react'
import { Button } from '../../../components/ui/Button'
import { Panel } from '../../../components/ui/Panel'
import { MUCHAS, VENTANA, pantallasAfectadas, porCuenta } from './resumen'

export function AvisoFallas({ datos, onRegistrar }) {
  const abiertas = datos.fallas.filter(f => !f.solucionada).length
  const afectadas = pantallasAfectadas(datos.fallas)
  const problematicas = porCuenta(datos.fallas, datos.pantallas, datos.hoy).filter(c => c.problematica)
  return (
    <Panel titulo="Fallas de las cuentas" detalle="El historial completo, por cuenta y por cliente, está en Fallas y Soporte"
      accion={<div className="flex flex-wrap items-center gap-3">
        <Link to="/admin/fallas" className="inline-flex items-center gap-1 text-sm font-semibold text-brand-dark hover:underline">Ver Fallas y Soporte <ArrowRight size={14} /></Link>
        <Button size="sm" onClick={onRegistrar}><Plus size={15} /> Registrar falla</Button>
      </div>}>
      <p className="text-sm text-slate-700">
        {abiertas ? <strong className="text-red-800">{abiertas} sin arreglar{afectadas > 0 && `, con ${afectadas} ${afectadas === 1 ? 'pantalla afectada' : 'pantallas afectadas'}`}. </strong> : 'No hay fallas sin arreglar. '}
        {problematicas.length > 0 && <>Con {MUCHAS} o más fallas en {VENTANA} días: <strong>{problematicas.map(c => c.cuentaId).join(', ')}</strong>.</>}
      </p>
    </Panel>
  )
}
