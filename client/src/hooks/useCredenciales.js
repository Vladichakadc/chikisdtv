// Contraseñas de cuentas padre bajo demanda. El Planificador ya no las recibe
// en sus cargas: se piden al backend solo cuando el admin decide verlas, y el
// backend deja constancia de quién las vio y para qué (motivo).
// Por defecto pide por pantalla; con POR_CUENTA, por cuenta padre.
import { useCallback, useRef, useState } from 'react'
import api from '../config/api'
import { useUi } from '../context/UiContext'

const POR_PANTALLA = { ruta: '/admin/planificador/credenciales', campo: 'idPantallas' }
export const POR_CUENTA = { ruta: '/admin/cuentas-padre/credenciales', campo: 'cuentaIds' }

export function useCredenciales({ ruta, campo } = POR_PANTALLA) {
  const { showToast } = useUi()
  const [passwords, setPasswords] = useState({})
  const cache = useRef({})

  // Devuelve el mapa { idPantalla: password } incluyendo las pedidas, o null si falla
  const revelar = useCallback(async (ids, motivo) => {
    const faltan = [...new Set((ids || []).filter(Boolean))].filter(id => !(id in cache.current))
    if (!faltan.length) return cache.current
    try {
      const r = await api.post(ruta, { [campo]: faltan, motivo })
      cache.current = { ...cache.current, ...(r.data?.credenciales || {}) }
      setPasswords(cache.current)
      return cache.current
    } catch (e) {
      showToast(e.response?.data?.error || 'No se pudieron cargar las contraseñas.', 'error')
      return null
    }
  }, [showToast, ruta, campo])

  // Descarta lo revelado (p. ej. tras recargar: las contraseñas pudieron cambiar)
  const olvidar = useCallback(() => { cache.current = {}; setPasswords({}) }, [])

  return { passwords, revelar, olvidar }
}
