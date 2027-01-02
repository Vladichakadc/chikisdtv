import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom'
import { LogOut, Menu, X, ChevronDown, ChevronsLeft, MessageCircle, Search } from 'lucide-react'
import { lazy, useCallback, useState, useEffect, useRef, Suspense, useLayoutEffect } from 'react'
import { cn } from '../utils/cn'
import { moduloDe } from '../utils/tabla'
import { grupoDe, navSections, paginaDe, unidaDe } from './navegacion'
import { PartesPagina } from './PartesPagina'
import { chikiVisible } from '../components/asistente/chikiVisible'
import { olvidarSaludo } from '../components/asistente/saludo'
import { leerPreferencia, prepararVoz } from '../components/asistente/voz'
import ChikiVivo from '../components/asistente/ChikiVivo'
import Fiesta from '../components/asistente/Fiesta'
import Protegido from '../components/ui/Protegido'
import BajarParaActualizar from '../components/ui/BajarParaActualizar'
import { LogoChiki } from '../components/ui/LogoChiki'
import Buscador from '../components/buscador/Buscador'
import WhatsAppNoAbrio from '../components/ui/WhatsAppNoAbrio'
import AvisoRecordatorios from '../components/asistente/AvisoRecordatorios'

/* ─── Estilos propios del shell: scrollbar fino, revelado del drawer,
       Motion se apaga con reduced-motion. ───── */
const SHELL_CSS = `
  .cx-nav::-webkit-scrollbar { width: 5px }
  .cx-nav::-webkit-scrollbar-track { background: transparent }
  .cx-nav::-webkit-scrollbar-thumb { background: rgba(148,163,184,.25); border-radius: 99px }
  .cx-nav:hover::-webkit-scrollbar-thumb { background: rgba(148,163,184,.45) }
  .cx-nav { scrollbar-width: thin; scrollbar-color: rgba(148,163,184,.3) transparent }

  @keyframes cx-item-in {
    from { opacity: 0; transform: translateX(-10px) }
    to   { opacity: 1; transform: translateX(0) }
  }
  .cx-stagger > * { animation: cx-item-in .32s cubic-bezier(.22,1,.36,1) both }
  .cx-stagger > *:nth-child(1) { animation-delay: .03s }
  .cx-stagger > *:nth-child(2) { animation-delay: .07s }
  .cx-stagger > *:nth-child(3) { animation-delay: .11s }
  .cx-stagger > *:nth-child(4) { animation-delay: .15s }
  .cx-stagger > *:nth-child(5) { animation-delay: .19s }

  @media (prefers-reduced-motion: reduce) {
    .cx-stagger > * { animation: none !important }
    .cx-motion { transition: none !important }
  }
`

// Se descarga la primera vez que se abre
const Asistente = lazy(() => import('../components/asistente/Asistente'))

// Menú abierto o contraído (solo desktop): se recuerda en este navegador
const CLAVE_MENU = 'chikisdtv:menu'

const TECLA = /Mac|iPhone|iPad/.test(navigator.platform || '') ? '⌘K' : 'Ctrl K'

export default function DashboardLayout() {
  const navigate = useNavigate()
  const location = useLocation()
  const [open, setOpenEstado] = useState(() => localStorage.getItem(CLAVE_MENU) !== 'contraido') // desktop: expandido / rail de iconos
  const setOpen = (v) => { setOpenEstado(v); localStorage.setItem(CLAVE_MENU, v ? 'abierto' : 'contraido') }
  const [mobileOpen, setMobileOpen] = useState(false)
  const [asistente, setAsistente] = useState({ abierto: false, usado: false })
  // El permiso para hablar en voz alta se pide dentro del toque que abre a Chiki
  const abrir = (extra) => { if (leerPreferencia()) prepararVoz(); setAsistente({ abierto: true, usado: true, ...extra }) }
  const abrirAsistente = () => abrir()
  // El color de las tablas depende del módulo abierto (components/ui/tabla.css)
  useLayoutEffect(() => { document.documentElement.dataset.modulo = moduloDe(location.pathname) }, [location.pathname])
  const preguntarAChiki = (texto) => abrir({ pedido: { texto } })
  // Buscador rápido: la lupa del menú o Ctrl+K (⌘K). No se abre encima de otra ventana
  const [buscando, setBuscando] = useState(false)
  const abrirBuscador = () => { setMobileOpen(false); setBuscando(true) }
  const cerrarBuscador = useCallback(() => setBuscando(false), [])
  useEffect(() => {
    const tecla = (e) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== 'k') return
      e.preventDefault()
      if (!document.querySelector('[aria-modal="true"]')) setBuscando(true)
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [])
  // Al cerrar, el teclado vuelve al botón que lo abre y no al inicio de la página
  useEffect(() => {
    if (!asistente.usado || asistente.abierto || document.activeElement !== document.body) return
    ;[...document.querySelectorAll('[data-abrir-chiki]')].find(b => b.getClientRects().length)?.focus({ preventScroll: true })
  }, [asistente])
  // En el iPhone el teclado corre toda la página hacia arriba y a veces no la devuelve:
  // quedaba la barra fuera de la vista y la pantalla parecía trabada
  useEffect(() => {
    let t
    const vuelve = () => {
      clearTimeout(t)
      t = setTimeout(() => { if (!/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '') && window.scrollY > 0) window.scrollTo(0, 0) }, 120)
    }
    document.addEventListener('focusout', vuelve)
    return () => { clearTimeout(t); document.removeEventListener('focusout', vuelve) }
  }, [])
  // Bajar con el dedo vuelve a montar la página abierta: pide sus datos otra vez
  const area = useRef(null), caja = useRef(null)
  const [vez, setVez] = useState(0)
  const [expanded, setExpanded] = useState({})    // submenús abiertos, por ruta del padre

  const pagina = paginaDe(location.pathname), unida = unidaDe(location.pathname)
  const nombre = localStorage.getItem('name') || 'Administrador'

  // Al cambiar de página: cierra el drawer móvil, muestra los análisis de su
  // grupo y pone su nombre en la pestaña del navegador
  useEffect(() => {
    setMobileOpen(false)
    const grupo = grupoDe(location.pathname)
    if (grupo) setExpanded(prev => ({ ...prev, [grupo.to]: true }))
    document.title = pagina ? `${pagina.label} · ChikidsTV` : 'ChikidsTV'
  }, [location.pathname, pagina])

  const handleLogout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('role')
    olvidarSaludo()
    navigate('/login')
  }

  const showLabels = open || mobileOpen

  return (
    <div className="h-screen supports-[height:100dvh]:h-dvh bg-ui-background flex overflow-hidden">
      <style>{SHELL_CSS}</style>

      {/* Overlay detrás del drawer en mobile */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-sm md:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* ─── Sidebar ─────────────────────────────────────────────────────── */}
      <aside
        className={cn(
          'cx-motion relative z-50 flex flex-col text-white transition-[width,transform] duration-300',
          'bg-gradient-to-b from-slate-900 via-slate-900 to-[#0a1120]',
          // Mobile: drawer fijo con borde redondeado
          'fixed inset-y-0 left-0 w-[19rem] max-w-[85vw]',
          'rounded-r-2xl md:rounded-none',
          mobileOpen ? 'translate-x-0 shadow-2xl shadow-black/50' : '-translate-x-full',
          // Desktop: en flujo normal
          'md:relative md:translate-x-0 md:inset-y-auto md:left-auto md:flex-shrink-0 md:shadow-none',
          open ? 'md:w-[16.5rem]' : 'md:w-[4.75rem]',
        )}
      >
        {/* Glow ambiental sutil de marca */}
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-44 overflow-hidden">
          <div className="absolute -top-16 -left-10 h-44 w-44 rounded-full bg-brand-primary/15 blur-3xl" />
        </div>

        {/* Cabecera / marca */}
        <div
          className={cn(
            'relative flex items-center flex-shrink-0 gap-3 px-4 pt-4 pb-4',
            !showLabels && 'md:justify-center md:px-0'
          )}
        >
          <LogoChiki size={40} />
          {showLabels && (
            <div className="min-w-0 flex-1">
              <div className="text-lg font-extrabold leading-tight tracking-tight">
                Chikids<span className="text-brand-primary">TV</span>
              </div>
              <div className="text-[11px] font-medium tracking-wide text-slate-400">Panel Administrador</div>
            </div>
          )}
          {/* Colapsar (desktop) */}
          {showLabels && (
            <button
              onClick={() => setOpen(false)}
              className="hidden md:grid h-8 w-8 place-items-center rounded-lg text-slate-400
                         transition-colors hover:bg-white/10 hover:text-white"
              aria-label="Colapsar menú"
              title="Colapsar menú"
            >
              <ChevronsLeft size={16} />
            </button>
          )}
          {/* Cerrar drawer (mobile) */}
          <button
            onClick={() => setMobileOpen(false)}
            className="grid h-9 w-9 place-items-center rounded-lg text-slate-400
                       transition-colors hover:bg-white/10 hover:text-white md:hidden"
            aria-label="Cerrar menú"
          >
            <X size={18} />
          </button>
        </div>

        {/* Botón expandir cuando está colapsado */}
        {!showLabels && (
          <button
            onClick={() => setOpen(true)}
            className="mx-auto mb-1 hidden md:grid h-8 w-8 place-items-center rounded-lg text-slate-400
                       transition-colors hover:bg-white/10 hover:text-white"
            aria-label="Expandir menú"
            title="Expandir menú"
          >
            <Menu size={16} />
          </button>
        )}

        <div className="mx-4 h-px flex-shrink-0 bg-gradient-to-r from-transparent via-slate-700/80 to-transparent" />

        <div className={cn('flex-shrink-0 px-3 pt-3', !showLabels && 'md:grid md:place-items-center')}>
          <button type="button" onClick={abrirBuscador} aria-label="Buscar cliente, cuenta o página" title={showLabels ? undefined : `Buscar (${TECLA})`}
            className={cn('flex min-h-[42px] items-center gap-3 rounded-xl bg-white/[.07] text-[13.5px] text-slate-300 ring-1 ring-white/10 transition-colors hover:bg-white/[.12] hover:text-white touch-manipulation md:min-h-[38px]', showLabels ? 'w-full px-3' : 'w-full px-3 md:w-11 md:justify-center md:px-0')}>
            <Search size={17} className="flex-shrink-0" />
            {showLabels && <><span className="flex-1 text-left">Buscar</span><kbd className="hidden font-sans text-[11px] text-slate-400 md:inline">{TECLA}</kbd></>}
          </button>
        </div>

        {/* ─── Navegación ──────────────────────────────────────────────────── */}
        <nav className={cn('cx-nav flex-1 overflow-y-auto overflow-x-hidden py-3', mobileOpen && 'cx-stagger')}>
          {navSections.map((section, si) => (
            <div key={section.label ?? 'inicio'} className={cn('px-3', si > 0 && 'mt-3.5')}>
              {showLabels ? section.label && (
                <p className="px-3 pb-1 text-[11px] font-semibold text-slate-400 select-none">{section.label}</p>
              ) : (
                si > 0 && <div className="mx-2 mb-3 h-px bg-slate-700/60" />
              )}

              <div className="space-y-0.5">
                {section.items.map((item) => {
                  const Icon = item.icon
                  const hasSubs = !!item.subItems?.length
                  const isSubActive = item.subItems?.some(sub => location.pathname === sub.to)
                  const isExpanded = !!expanded[item.to]

                  return (
                    <div key={item.to}>
                      <div className="relative flex items-center">
                        <NavLink
                          to={item.to}
                          end={item.end}
                          title={showLabels ? undefined : item.label}
                          aria-label={showLabels ? undefined : item.label}
                          className={({ isActive }) => cn(
                            'flex min-h-[42px] md:min-h-[38px] flex-1 items-center gap-3 rounded-xl px-3 py-2.5 md:py-2',
                            'text-[13.5px] font-medium transition duration-200 touch-manipulation',
                            hasSubs && showLabels && 'pr-9',
                            !showLabels && 'md:justify-center md:px-0',
                            isActive || unida === item
                              ? 'bg-gradient-to-r from-brand-primary to-orange-500 text-white shadow-lg shadow-brand-primary/30'
                              : isSubActive
                                ? 'bg-white/[.06] text-white'
                                : 'text-slate-300 hover:bg-white/[.06] hover:text-white active:bg-white/10'
                          )}
                        >
                          <Icon size={18} strokeWidth={2} className="flex-shrink-0" />
                          {showLabels && <span className="truncate">{item.label}</span>}
                        </NavLink>

                        {/* Toggle de submenú */}
                        {hasSubs && showLabels && (
                          <button
                            onClick={() => setExpanded(prev => ({ ...prev, [item.to]: !prev[item.to] }))}
                            className={cn(
                              'absolute right-1.5 grid h-7 w-7 place-items-center rounded-lg',
                              'text-slate-500 transition duration-200 hover:bg-white/10 hover:text-white',
                              (isSubActive || location.pathname === item.to) && 'text-white/80'
                            )}
                            aria-label={`${isExpanded ? 'Contraer' : 'Expandir'} ${item.label}`}
                            aria-expanded={isExpanded}
                          >
                            <ChevronDown
                              size={14}
                              className={cn('cx-motion transition-transform duration-200', isExpanded && 'rotate-180')}
                            />
                          </button>
                        )}
                      </div>

                      {/* Rail contraído: los análisis del grupo actual, como iconos */}
                      {hasSubs && !showLabels && grupoDe(location.pathname) === item && item.subItems.map(sub => (
                        <NavLink key={sub.to} to={sub.to} title={sub.label} aria-label={sub.label}
                          className={({ isActive }) => cn('mx-auto mt-0.5 grid h-8 w-9 place-items-center rounded-lg', isActive ? 'bg-white/10 text-brand-primary' : 'text-slate-400 hover:bg-white/10 hover:text-white')}>
                          <sub.icon size={15} />
                        </NavLink>
                      ))}

                      {/* Submenú colapsable (truco grid-rows para animar altura) */}
                      {hasSubs && showLabels && (
                        <div
                          className={cn(
                            'cx-motion grid transition-[grid-template-rows,opacity] duration-300 ease-out',
                            isExpanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                          )}
                        >
                          <div className={cn('min-h-0 overflow-hidden', !isExpanded && 'invisible')}>
                            <div className="relative ml-[1.35rem] mt-0.5 space-y-0.5 border-l border-slate-700/60 pl-3 pb-1">
                              {item.subItems.map(sub => {
                                const SubIcon = sub.icon
                                return (
                                  <NavLink
                                    key={sub.to}
                                    to={sub.to}
                                    className={({ isActive }) => cn(
                                      'relative flex min-h-[36px] items-center gap-2.5 rounded-lg px-2.5 py-1.5',
                                      'text-[12.5px] font-medium transition-colors duration-150',
                                      isActive
                                        ? 'bg-white/[.07] text-brand-primary'
                                        : 'text-slate-400 hover:bg-white/[.05] hover:text-slate-200'
                                    )}
                                  >
                                    {({ isActive }) => (
                                      <>
                                        {/* Marcador sobre el riel guía */}
                                        <span
                                          aria-hidden
                                          className={cn(
                                            'absolute -left-[calc(0.75rem+1.5px)] h-1.5 w-1.5 rounded-full transition-colors',
                                            isActive ? 'bg-brand-primary shadow-[0_0_8px_rgba(249,115,22,.8)]' : 'bg-slate-700'
                                          )}
                                        />
                                        <SubIcon size={14} className="flex-shrink-0" />
                                        <span className="truncate">{sub.label}</span>
                                      </>
                                    )}
                                  </NavLink>
                                )
                              })}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* ─── Footer: usuario + cerrar sesión ─────────────────────────────── */}
        <div className="flex-shrink-0 border-t border-slate-800/80 bg-slate-950/40 px-3 py-3
                        pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className={cn('flex items-center gap-3', !showLabels && 'md:flex-col md:gap-2')}>
            <div className="grid h-9 w-9 flex-shrink-0 place-items-center rounded-full
                            bg-gradient-to-br from-slate-600 to-slate-700 text-sm font-bold text-white
                            ring-2 ring-slate-700/80">
              {nombre.trim()[0].toUpperCase()}
            </div>
            {showLabels && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-semibold text-slate-200">{nombre}</p>
                {nombre !== 'Administrador' && <p className="truncate text-[11px] text-slate-400">Administrador</p>}
              </div>
            )}
            <div>
              <button
                onClick={handleLogout}
                className="grid h-9 w-9 place-items-center rounded-lg text-slate-400
                           transition-colors hover:bg-red-500/15 hover:text-red-400 touch-manipulation"
                aria-label="Cerrar sesión"
                title="Cerrar sesión"
              >
                <LogOut size={17} />
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* ─── Área de contenido ───────────────────────────────────────────── */}
      <div ref={area} className="flex-1 flex flex-col overflow-hidden min-w-0">
        <BajarParaActualizar area={area} caja={caja} onActualizar={() => setVez(v => v + 1)} />

        {/* Header sticky — solo mobile */}
        <header className="md:hidden flex h-14 flex-shrink-0 items-center gap-2 border-b border-slate-800
                           bg-slate-900/95 px-3 text-white backdrop-blur supports-[backdrop-filter]:bg-slate-900/85">
          <button
            onClick={() => setMobileOpen(true)}
            className="grid h-10 w-10 place-items-center rounded-xl transition-colors
                       hover:bg-white/10 active:bg-white/15 touch-manipulation"
            aria-label="Abrir menú"
          >
            <Menu size={22} />
          </button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-bold leading-tight">
              {(unida || pagina)?.label ?? <>Chikids<span className="text-brand-primary">TV</span></>}
            </p>
            {pagina && <p className="text-[10px] font-medium text-slate-400 leading-tight">ChikidsTV · Admin</p>}
          </div>
          <button type="button" onClick={abrirBuscador} aria-label="Buscar cliente, cuenta o página"
            className="grid h-10 w-10 flex-shrink-0 place-items-center rounded-xl transition-colors hover:bg-white/10 active:bg-white/15 touch-manipulation">
            <Search size={20} />
          </button>
          {/* Con Chiki en la página se le toca a él; oculto, queda este botón */}
          {!chikiVisible() && (
            <button
              data-abrir-chiki onClick={abrirAsistente}
              className="flex h-10 items-center gap-1.5 rounded-xl px-3 text-[13px] font-semibold transition-colors
                         hover:bg-white/10 active:bg-white/15 touch-manipulation"
            >
              <MessageCircle size={18} className="text-brand-primary" /> Preguntar
            </button>
          )}
        </header>

        <main ref={caja} className="flex-1 overflow-y-auto overscroll-y-none">
          {/* Espacio al final para que Chiki no tape lo último de la página */}
          <div className={cn('p-3 md:p-6', chikiVisible() && 'pb-24 md:pb-36')}>
            {unida && <PartesPagina pagina={unida} />}
            {/* Suspense local: al navegar entre páginas el shell (sidebar/header)
                permanece visible y solo el contenido muestra el loader */}
            <Protegido key={`${location.pathname}|${vez}`}>
            <Suspense fallback={
              <div className="flex flex-col items-center justify-center py-24 gap-3">
                <div className="w-9 h-9 rounded-full border-[3px] border-orange-200 border-t-brand-primary animate-spin" />
                <p className="text-sm text-gray-400">Cargando…</p>
              </div>
            }>
              <Outlet />
            </Suspense>
            </Protegido>
          </div>
        </main>
      </div>

      {/* Asistente: Chiki camina por la página y al tocarlo se abre el chat */}
      {!asistente.abierto && !chikiVisible() && (
        <button
          data-abrir-chiki onClick={abrirAsistente}
          className="fixed bottom-5 right-5 z-30 hidden md:flex h-11 items-center gap-2 rounded-full bg-brand-accent px-4
                     text-sm font-semibold text-white shadow-lg transition-colors hover:bg-slate-700
                     focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary"
        >
          <MessageCircle size={18} className="text-brand-primary" /> Preguntar
        </button>
      )}
      {buscando && <Protegido callado><Buscador onCerrar={cerrarBuscador} onPreguntar={preguntarAChiki} /></Protegido>}
      <Protegido callado><AvisoRecordatorios /></Protegido>
      <Protegido callado><WhatsAppNoAbrio /></Protegido>
      <Protegido callado><Fiesta /></Protegido>
      <Protegido callado>{!asistente.abierto && chikiVisible() && <ChikiVivo onAbrir={abrirAsistente} onPreguntar={preguntarAChiki} />}</Protegido>
      {asistente.usado && (
        <Protegido callado>
        <Suspense fallback={null}>
          <Asistente abierto={asistente.abierto} pedido={asistente.pedido} onCerrar={() => setAsistente(a => ({ ...a, abierto: false }))} />
        </Suspense>
        </Protegido>
      )}
    </div>
  )
}
