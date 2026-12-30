import { useState } from 'react'
import { useEsMovil } from './useEsMovil'

// En el celular las listas largas no llevan su propio desplazamiento (atrapaba el dedo
// y la página no se movía): se muestran por partes y `VerMas` trae las siguientes. En
// el computador va la lista completa dentro de su caja.
export function usePorPartes(lista, paso = 30) {
  const movil = useEsMovil(767)
  const [tope, setTope] = useState(paso)
  const todas = lista || [], filas = movil && todas.length > tope ? todas.slice(0, tope) : todas
  return { filas, quedan: todas.length - filas.length, paso, onMas: () => setTope(t => t + paso) }
}
