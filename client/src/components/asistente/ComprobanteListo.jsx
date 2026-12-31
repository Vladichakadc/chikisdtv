import { lazy, Suspense, useState } from 'react'
import { createPortal } from 'react-dom'
import { Loader2, Receipt } from 'lucide-react'
import { Button } from '../ui/Button'

const ComprobanteModal = lazy(() => import('../../pages/admin/planificador/ComprobanteModal').then(m => ({ default: m.ComprobanteModal })))
// Se abre solo una vez: al volver a mostrar el chat queda el botón
const abiertos = new WeakSet()

// El comprobante que preparó Chiki: el mismo del Planificador, encima del chat.
// La persona elige las cuentas, lo revisa y lo envía.
export default function ComprobanteListo({ c }) {
  const [abierto, setAbierto] = useState(() => !abiertos.has(c) && !!abiertos.add(c))
  return (<>
    <Button size="sm" onClick={() => setAbierto(true)}><Receipt size={15} /> Ver el comprobante</Button>
    {abierto && createPortal(
      <Suspense fallback={<div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 text-white"><Loader2 className="animate-spin" aria-label="Abriendo el comprobante" /></div>}>
        <ComprobanteModal row={c.row} inicio="comprobante" soloEsta={c.soloEsta} onClose={() => setAbierto(false)} />
      </Suspense>, document.body)}
  </>)
}
