import { Link } from 'react-router-dom'
import { cn } from '../../utils/cn'

export const rutaFicha = (customerId) => `/admin/clients/${encodeURIComponent(String(customerId).trim())}`

// Nombre de un cliente que abre su ficha. Sin ID no hay ficha: queda el texto.
export function EnlaceCliente({ id, className, children }) {
  if (!String(id ?? '').trim() || !children) return children || '—'
  return (
    <Link to={rutaFicha(id)} title="Ver ficha del cliente"
      className={cn('underline decoration-dotted decoration-slate-400 underline-offset-[3px] hover:text-brand-dark hover:decoration-solid', className)}>{children}</Link>
  )
}
