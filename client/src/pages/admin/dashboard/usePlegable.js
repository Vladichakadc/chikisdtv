import { useState } from 'react'

// Sección que se puede ocultar; la preferencia se recuerda en este navegador
export function usePlegable(clave, inicial) {
  const [abierta, setAbierta] = useState(() => {
    try { const v = localStorage.getItem(clave); return v === null ? inicial : v === '1' } catch { return inicial }
  })
  const alternar = () => {
    try { localStorage.setItem(clave, abierta ? '0' : '1') } catch { /* sin almacenamiento */ }
    setAbierta(!abierta)
  }
  return [abierta, alternar]
}
