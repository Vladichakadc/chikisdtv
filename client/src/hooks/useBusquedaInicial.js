import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

// El buscador rápido abre una página con algo ya buscado: state { buscar: '…' }.
// `alBuscar` también quita los filtros guardados, que podrían esconderlo.
export function useBusquedaInicial(alBuscar) {
  const { state } = useLocation()
  useEffect(() => {
    if (!state?.buscar) return
    alBuscar(state.buscar)
    window.history.replaceState({}, '') // al recargar no se repite
  }, [state]) // eslint-disable-line react-hooks/exhaustive-deps
}
