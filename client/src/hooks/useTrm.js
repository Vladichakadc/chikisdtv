import { useCallback, useEffect, useRef, useState } from 'react'
import api from '../config/api'

const dos = (v) => Math.round(Number(v) * 100) / 100

// TRM de un día (sin fecha, la de hoy) para cualquier formulario en dólares. Se pide cada
// vez que el formulario se abre o cambia la fecha: así nunca queda la de ayer. Lo que la
// persona escribe a mano manda hasta que toque “Usar la del día”.
//   valor: texto para el campo · numero: lo que se usa en la cuenta (0 si falta)
export function useTrm(activa = true, fecha) {
  const [info, setInfo] = useState(null)
  const [estado, setEstado] = useState('cargando') // 'cargando' | 'lista' | 'error'
  const [escrita, setEscrita] = useState(null)
  const pedido = useRef(0)

  const consultar = useCallback(() => {
    const n = ++pedido.current
    setEstado('cargando')
    api.get('/admin/inventario-equipos/trm', { params: fecha ? { fecha } : {} })
      .then(({ data }) => { if (n !== pedido.current) return; setInfo(data?.trm > 0 ? data : null); setEstado(data?.trm > 0 ? 'lista' : 'error') })
      .catch(() => { if (n === pedido.current) { setInfo(null); setEstado('error') } })
  }, [fecha])
  useEffect(() => {
    if (activa) consultar()
    return () => { pedido.current += 1 } // una respuesta vieja ya no cuenta
  }, [activa, consultar])

  const delDia = estado === 'lista' ? dos(info.trm) : null
  const valor = escrita ?? (delDia == null ? '' : String(delDia))
  return { valor, numero: Number(valor) > 0 ? Number(valor) : 0, info, estado, delDia, aMano: escrita != null, escribir: setEscrita, usarDelDia: () => setEscrita(null), consultar }
}
