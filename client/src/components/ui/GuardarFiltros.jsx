import { useState } from 'react'
import { Bookmark, BookmarkCheck, BookmarkX } from 'lucide-react'
import { Button } from './Button'
import { useUi } from '../../context/UiContext'
import { cn } from '../../utils/cn'
import { filtrosGuardados, guardarFiltros, mismosFiltros } from '../../utils/filtrosGuardados'

// Botón que deja los filtros elegidos como los de entrada del módulo.
// La página arranca con filtrosIniciales(modulo, vacios).
export function GuardarFiltros({ modulo, valores, vacios, className }) {
  const { showToast } = useUi()
  const [guardados, setGuardados] = useState(() => filtrosGuardados(modulo, vacios))
  const sinFiltros = mismosFiltros(vacios, valores)
  const alDia = guardados ? mismosFiltros(guardados, valores) : sinFiltros
  const quitar = !!guardados && sinFiltros

  const guardar = () => {
    if (!guardarFiltros(modulo, valores, vacios)) { showToast('Este navegador no permite guardar los filtros.', 'error'); return }
    setGuardados(filtrosGuardados(modulo, vacios))
    showToast(quitar ? 'Filtros guardados eliminados. Este módulo abrirá sin filtros.' : 'Filtros guardados. Este módulo abrirá con ellos en este equipo.', 'success')
  }

  const Icono = quitar ? BookmarkX : guardados && alDia ? BookmarkCheck : Bookmark
  return (
    <Button type="button" size="sm" variant="secondary" onClick={guardar} disabled={alDia} className={cn('whitespace-nowrap flex-shrink-0', guardados && alDia && 'text-emerald-700 disabled:opacity-100', className)}
      title={alDia && !guardados ? 'Elige algún filtro para poder guardarlo' : undefined}>
      <Icono size={15} aria-hidden="true" /> {quitar ? 'Quitar filtros guardados' : guardados && alDia ? 'Filtros guardados' : 'Guardar filtros'}
    </Button>
  )
}
