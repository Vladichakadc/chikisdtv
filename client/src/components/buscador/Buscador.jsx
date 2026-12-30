import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { CornerDownLeft, KeyRound, MessageCircle, Search, Tv, User, UserX, X } from 'lucide-react'
import api from '../../config/api'
import { cn } from '../../utils/cn'
import { rutaFicha } from '../ui/EnlaceCliente'
import { FRECUENTES, buscar, conGarantia, detalleCliente, detalleCuenta, detalleEquipo, plano, tono } from './buscar'

// La última lista queda en memoria (nunca en el navegador: son datos de clientes)
// para que al abrir otra vez ya haya qué mostrar mientras llega la nueva
let sabido = null
const TONO = { mal: 'text-red-700', ojo: 'text-amber-700', bien: 'text-slate-500' }
const CURVA = 'cubic-bezier(0.22, 1, 0.36, 1)'

export default function Buscador({ onCerrar, onPreguntar }) {
  const navigate = useNavigate()
  const [texto, setTexto] = useState('')
  const [datos, setDatos] = useState(sabido)
  const [falla, setFalla] = useState(false)
  const [marcada, setMarcada] = useState(0)
  const caja = useRef(null), volver = useRef(document.activeElement)

  useEffect(() => {
    let vivo = true
    api.get('/admin/buscador').then(r => { sabido = r.data; if (vivo) { setDatos(r.data); setFalla(false) } }).catch(() => { if (vivo) setFalla(true) })
    return () => { vivo = false }
  }, [])
  // Al cerrar sin elegir, el teclado vuelve a donde estaba
  useEffect(() => { const antes = volver.current; return () => { if (antes?.isConnected) antes.focus?.({ preventScroll: true }) } }, [])

  const q = texto.trim()
  const { grupos, filas } = useMemo(() => {
    const ir = (a, state) => () => { onCerrar(); navigate(a, state ? { state } : undefined) }
    const pagina = (p) => ({ clave: `p${p.to}`, icono: p.icon, titulo: p.label, ir: ir(p.to) })
    const r = q ? buscar(q, datos || {}) : null
    const grupos = !q ? [{ nombre: 'Ir a', filas: FRECUENTES.map(pagina) }] : [
      { nombre: 'Clientes', filas: r.clientes.map(c => ({ clave: `c${c.id}`, icono: c.baja ? UserX : User, titulo: c.nombre || c.nicks[0], detalle: detalleCliente(c), tono: tono(c.dias), ir: c.sinFicha ? ir('/admin/planificador', { buscar: c.pantallas[0] }) : ir(rutaFicha(c.id)) })) },
      { nombre: 'Cuentas padre', filas: r.cuentas.map(c => ({ clave: `k${c.id}`, icono: KeyRound, titulo: c.id, detalle: detalleCuenta(c), tono: tono(c.dias), ir: ir('/admin/planificador', { buscar: c.id }) })) },
      { nombre: 'Equipos', filas: r.equipos.map(e => ({ clave: `e${e.serial}`, icono: Tv, titulo: [e.equipo, e.serial].filter(Boolean).join(' · '), detalle: detalleEquipo(e), tono: e.garantia && !conGarantia(e) ? 'mal' : null,
        ir: e.customerId ? ir(rutaFicha(e.customerId)) : ir(e.fecha ? '/admin/ventas-dispositivos' : '/admin/devices', { buscar: e.serial }) })) },
      { nombre: 'Páginas', filas: r.paginas.map(pagina) },
      { nombre: 'Chiki', filas: [{ clave: 'chiki', icono: MessageCircle, titulo: `Preguntarle a Chiki: “${q}”`, ir: () => { onCerrar(); onPreguntar(q) } }] },
    ].filter(g => g.filas.length)
    // "bajas" es una página antes que un apellido parecido
    if (r?.paginas.length && plano(r.paginas[0].label).split(' ').includes(plano(q))) grupos.unshift(...grupos.splice(grupos.findIndex(g => g.nombre === 'Páginas'), 1))
    return { grupos, filas: grupos.flatMap(g => g.filas) }
  }, [q, datos, navigate, onCerrar, onPreguntar])

  const cual = Math.min(marcada, filas.length - 1)
  useEffect(() => { document.getElementById(`busca-${cual}`)?.scrollIntoView({ block: 'nearest' }) }, [cual, filas])

  const tecla = (e) => {
    if (e.nativeEvent.isComposing) return
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onCerrar() }
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setMarcada((cual + (e.key === 'ArrowDown' ? 1 : -1) + filas.length) % filas.length) }
    else if (e.key === 'Enter' && e.target === caja.current) { e.preventDefault(); filas[cual]?.ir() }
    else if (e.key === 'Tab') { e.preventDefault(); caja.current?.focus() } // la ventana solo tiene el campo; el resto va con flechas
  }
  const vacio = q && datos && filas.length === 1
  let i = -1
  return createPortal(
    <div className="fixed inset-0 z-[80] flex justify-center bg-slate-950/50 sm:px-4 sm:pt-[12vh]" onMouseDown={e => { if (e.target === e.currentTarget) onCerrar() }} onKeyDown={tecla}>
      <div role="dialog" aria-modal="true" aria-label="Buscador"
        className="t-menu flex h-dvh w-full flex-col overflow-hidden bg-white shadow-2xl sm:h-auto sm:max-h-[66vh] sm:max-w-xl sm:self-start sm:rounded-2xl" style={{ animationTimingFunction: CURVA }}>
        <div className="flex flex-shrink-0 items-center gap-2.5 border-b border-ui-border px-4 pt-[env(safe-area-inset-top)]">
          <Search size={19} aria-hidden className="flex-shrink-0 text-brand-primary" />
          <input ref={caja} autoFocus type="text" inputMode="search" enterKeyHint="go" autoComplete="off" autoCorrect="off" spellCheck={false} maxLength={120}
            role="combobox" aria-expanded="true" aria-controls="busca-lista" aria-activedescendant={filas.length ? `busca-${cual}` : undefined} aria-label="Buscar un cliente, un teléfono, un serial, una cuenta o una página"
            value={texto} onChange={e => { setTexto(e.target.value); setMarcada(0) }} placeholder="Cliente, teléfono, serial, cuenta…"
            className="h-14 min-w-0 flex-1 bg-transparent text-base text-brand-accent placeholder:text-slate-500 focus:outline-none" />
          <button type="button" onClick={onCerrar} aria-label="Cerrar buscador" className="grid h-10 w-10 flex-shrink-0 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-brand-accent"><X size={18} /></button>
        </div>

        <div id="busca-lista" role="listbox" aria-label="Resultados" className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
          {falla && !datos && <p role="status" className="px-3 py-2 text-sm text-amber-800">No pude traer los clientes. Puedes ir a una página o preguntarle a Chiki.</p>}
          {!datos && !falla && q && <p role="status" className="px-3 py-2 text-sm text-slate-600">Trayendo los clientes…</p>}
          {vacio && <p role="status" className="px-3 py-2 text-sm text-slate-600">No hay clientes, cuentas, equipos ni páginas con “{q}”.</p>}
          {grupos.map(g => (
            <div key={g.nombre} role="group" aria-label={g.nombre} className="pb-1.5">
              {g.nombre !== 'Chiki' && <p aria-hidden className="px-3 pb-1 pt-1.5 text-xs font-semibold text-slate-500">{g.nombre}</p>}
              {g.filas.map(f => {
                i += 1
                const k = i, activa = k === cual, Icono = f.icono
                return (
                  <div key={f.clave} id={`busca-${k}`} role="option" aria-selected={activa} onClick={f.ir} onMouseMove={() => { if (!activa) setMarcada(k) }}
                    className={cn('flex min-h-[46px] cursor-pointer select-none items-center gap-3 rounded-xl px-3 py-2', activa && 'bg-orange-50', g.nombre === 'Chiki' && 'border-t border-ui-border')}>
                    <Icono size={17} aria-hidden className={cn('flex-shrink-0', activa ? 'text-brand-dark' : 'text-slate-500')} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-brand-accent">{f.titulo}</span>
                      {f.detalle && <span className={cn('block text-[12.5px] leading-snug tabular-nums', TONO[f.tono] || 'text-slate-500')}>{f.detalle}</span>}
                    </span>
                    {activa && <CornerDownLeft size={15} aria-hidden className="hidden flex-shrink-0 text-slate-500 sm:block" />}
                  </div>
                )
              })}
            </div>
          ))}
        </div>
        <p aria-hidden className="hidden flex-shrink-0 border-t border-ui-border px-4 py-2 text-xs text-slate-500 sm:block">Flechas para moverte, Enter para abrir, Esc para cerrar</p>
      </div>
    </div>, document.body)
}
