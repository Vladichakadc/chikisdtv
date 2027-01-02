import { NavLink } from 'react-router-dom'
import { BarChart3 } from 'lucide-react'
import { cn } from '../utils/cn'

// Las dos partes de una página unida: sus datos y su análisis. Cada una tiene su propia
// dirección, así que los enlaces, los favoritos y “atrás” siguen funcionando.
export function PartesPagina({ pagina }) {
  const partes = [{ to: pagina.to, texto: pagina.parte, icon: pagina.icon }, { to: pagina.analisis.to, texto: 'Análisis', icon: BarChart3 }]
  return (
    <nav aria-label={`Partes de ${pagina.label}`} className="mx-auto mb-4 flex max-w-md gap-1 rounded-xl border border-ui-border bg-ui-surface p-1 shadow-card md:mx-0 md:max-w-xs print:hidden">
      {partes.map(({ to, texto, icon: Icon }) => (
        <NavLink key={to} to={to} end
          className={({ isActive }) => cn('flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-lg px-3 text-sm font-semibold transition-colors touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary',
            isActive ? 'bg-brand-accent text-white' : 'text-slate-600 hover:bg-slate-100 hover:text-brand-accent')}>
          <Icon size={16} aria-hidden="true" /> {texto}
        </NavLink>
      ))}
    </nav>
  )
}
