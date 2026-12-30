import { useEffect, useRef } from 'react'
import './chiki.css'
import { CARAS_TRABAJO, EMOCIONES, HERRAMIENTAS } from './herramientasChiki'
import { TRAJES } from './trajesChiki'

const LINEA = { fill: 'none', className: 'stroke-orange-300', strokeWidth: 4, strokeLinecap: 'round', strokeLinejoin: 'round' }
const ojos = (y, alto) => <g className="chiki-ojos"><rect x="54" y={y} width="9" height={alto} rx="4.5" /><rect x="97" y={y} width="9" height={alto} rx="4.5" /></g>
const FELIZ = <path d="M52 60q8-12 16 0M92 60q8-12 16 0M67 71q13 14 26 0" {...LINEA} />

export const CARAS = {
  ...EMOCIONES,
  reposo: <>{ojos(49, 16)}<path d="M71 74q9 7 18 0" {...LINEA} /></>,
  saluda: FELIZ,
  baila: <><path d="M52 60q8-12 16 0M92 60q8-12 16 0" {...LINEA} /><ellipse className="chiki-boca" cx="80" cy="75" rx="11" ry="7" /></>,
  oye: <><circle cx="60" cy="57" r="9" /><circle cx="100" cy="57" r="9" /><circle cx="63" cy="54" r="3" className="fill-brand-accent" /><circle cx="103" cy="54" r="3" className="fill-brand-accent" /><circle cx="80" cy="77" r="3.5" /></>,
  piensa: <><rect x="55" y="45" width="9" height="12" rx="4.5" /><rect x="96" y="45" width="9" height="12" rx="4.5" />{[67, 80, 93].map(x => <circle key={x} className="chiki-punto" cx={x} cy="74" r="4" />)}</>,
  habla: <>{ojos(46, 16)}<ellipse className="chiki-boca" cx="80" cy="76" rx="11" ry="7" /></>,
  bien: FELIZ,
  alerta: <><path d="M52 46l14 5M108 46l-14 5M71 78h18" {...LINEA} /><circle cx="61" cy="61" r="5.5" /><circle cx="99" cy="61" r="5.5" /></>,
  camina: <>{ojos(49, 16)}<path d="M71 74q9 7 18 0" {...LINEA} /></>,
  cuelga: <><circle cx="60" cy="56" r="8" /><circle cx="100" cy="56" r="8" /><ellipse cx="80" cy="77" rx="6" ry="7" /></>,
  mareado: <><g className="chiki-giro"><path d="M52 57a8 8 0 1 1 8 8a5 5 0 1 1 0-8" {...LINEA} strokeWidth={3} /></g><g className="chiki-giro"><path d="M92 57a8 8 0 1 1 8 8a5 5 0 1 1 0-8" {...LINEA} strokeWidth={3} /></g><path d="M69 77q5-5 11 0t11 0" {...LINEA} /></>,
  hambre: <><circle cx="60" cy="56" r="8" /><circle cx="100" cy="56" r="8" /><circle cx="63" cy="59" r="3" className="fill-brand-accent" /><circle cx="103" cy="59" r="3" className="fill-brand-accent" /><path d="M69 76q11 7 22 0" {...LINEA} /><path className="chiki-lengua" d="M82 79v3a4 4 0 0 0 8 0v-4z" /></>,
  come: <><path d="M52 60q8-12 16 0M92 60q8-12 16 0" {...LINEA} /><ellipse className="chiki-boca" cx="80" cy="76" rx="9" ry="7" /></>,
  bosteza: <><path d="M52 56q8 7 16 0M92 56q8 7 16 0" {...LINEA} /><ellipse className="chiki-bostezo" cx="80" cy="76" rx="9" ry="10" /></>,
  cansado: <><path d="M51 53h18M91 53h18" {...LINEA} /><path d="M54 55h12v3a6 6 0 0 1-12 0zM94 55h12v3a6 6 0 0 1-12 0zM71 77h18" {...LINEA} strokeWidth={3} /></>,
  estira: FELIZ,
  asiente: FELIZ,
  senala: <>{ojos(49, 16)}<path d="M69 73q11 10 22 0" {...LINEA} /></>,
  niega: <><path d="M54 46h12M94 46h12M71 78h18" {...LINEA} /><circle cx="60" cy="59" r="5.5" /><circle cx="100" cy="59" r="5.5" /></>,
  fiesta: <><path d="M52 60q8-12 16 0M92 60q8-12 16 0" {...LINEA} /><path className="chiki-boca" d="M66 71h28q-2 15-14 15T66 71z" /></>,
  juega: FELIZ,
  duerme: <path d="M52 58q8 8 16 0M92 58q8 8 16 0M74 77h12" {...LINEA} />,
}
const brazo = (d, x, lado, manga = 'stroke-slate-400', mano = 'fill-brand-primary') => <g className={`chiki-brazo chiki-brazo-${lado}`}><path d={d} fill="none" className={manga} strokeWidth="8" strokeLinecap="round" /><circle cx={x} cy="97" r="9" className={mano} strokeWidth="2" /></g>
const pierna = (x, lado, zapato = 'fill-brand-primary') => <g className={`chiki-pierna chiki-pierna-${lado}`}><path d={`M${x} 160v24`} fill="none" className="stroke-slate-400" strokeWidth="10" strokeLinecap="round" /><rect x={x - 13} y="181" width="26" height="13" rx="6.5" className={zapato} /></g>

// Lo que saca según de qué habla. Va encima del cuerpo, sin tapar la cara
const COSAS = {
  gafas: <g><path d="M48 49h64" className="stroke-slate-700" strokeWidth="5" strokeLinecap="round" /><path d="M48 49h27v8q0 11-13.5 11T48 57zM85 49h27v8q0 11-13.5 11T85 57z" className="fill-slate-700" /><path d="M54 53l5 9M91 53l5 9" className="stroke-slate-400" strokeWidth="2.5" strokeLinecap="round" /></g>,
  paraguas: <g><path d="M148 98V-10" className="stroke-slate-500" strokeWidth="4" strokeLinecap="round" /><path d="M92-2q4-34 56-36t56 36q-9-9-18 0-10-9-19 0-9-9-19 0-10-9-19 0-9-9-18 0-10-9-19 0z" className="fill-brand-primary" /></g>,
  bombillo: <g className="chiki-idea"><circle cx="146" cy="8" r="15" className="fill-amber-300" /><path d="M140 24h12M142 30h8" className="stroke-slate-500" strokeWidth="4" strokeLinecap="round" /><path d="M122 8h-7M177 8h-7M129-9l-5-5M163-9l5-5" className="stroke-amber-400" strokeWidth="3.5" strokeLinecap="round" /></g>,
  reloj: <g><circle cx="148" cy="92" r="19" className="fill-white stroke-slate-500" strokeWidth="4" /><path d="M148 81v11l8 5" fill="none" className="stroke-slate-700" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" /></g>,
  balon: <g className="chiki-balon"><circle cx="150" cy="183" r="11" className="fill-white stroke-slate-600" strokeWidth="3" /><path d="M150 178l5 4-2 6h-6l-2-6z" className="fill-slate-600" /></g>,
  plato: <g><path d="M124 92h44q-3 15-22 15t-22-15z" className="fill-white stroke-slate-500" strokeWidth="3" strokeLinejoin="round" /><path d="M129 91q2-14 17-14t17 14z" className="fill-amber-300 stroke-amber-500" strokeWidth="3" /><path className="chiki-vapor stroke-slate-400" d="M140 70q-4-5 0-10M152 70q-4-5 0-10" fill="none" strokeWidth="3" strokeLinecap="round" /></g>,
  tabla: <g><rect x="126" y="72" width="40" height="50" rx="5" className="fill-white stroke-slate-500" strokeWidth="3.5" /><rect x="138" y="66" width="16" height="10" rx="3" className="fill-slate-500" /><path d="M134 112V101M146 112V92M158 112V84" className="stroke-brand-primary" strokeWidth="6" strokeLinecap="round" /></g>,
}
export const EN_LA_MANO = new Set(['paraguas', 'reloj', 'tabla', 'plato'])

// Una maraca en cada mano, para la fiesta
const maraca = (x, lado) => <g className={`chiki-maraca chiki-maraca-${lado}`}><path d={`M${x} 104V82`} className="stroke-amber-700" strokeWidth="6" strokeLinecap="round" /><ellipse cx={x} cy="66" rx="13" ry="17" className="fill-rose-500" /><path d={`M${x - 12} 62q12 6 24 0M${x - 12} 71q12 6 24 0`} fill="none" className="stroke-amber-300" strokeWidth="4" /></g>
const FIESTA = { manos: 'dos', dibujo: <>{maraca(12, 'izq')}{maraca(148, 'der')}</> }

// Sigue con la mirada el puntero o el último toque, y vuelve al frente
function useMirada(ref, viva) {
  useEffect(() => {
    if (!viva) return undefined
    let cuadro = 0, vuelta = 0
    const poner = (x, y) => { ref.current?.style.setProperty('--mx', `${x}px`); ref.current?.style.setProperty('--my', `${y}px`) }
    const mirar = (e) => {
      cancelAnimationFrame(cuadro)
      cuadro = requestAnimationFrame(() => {
        const r = ref.current?.getBoundingClientRect()
        if (!r?.width) return
        const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2), lejos = Math.hypot(dx, dy) || 1, k = Math.min(1, lejos / 120)
        poner(Math.round((dx / lejos) * k * 60) / 10, Math.round((dy / lejos) * k * 40) / 10)
        clearTimeout(vuelta)
        vuelta = setTimeout(poner, 2500, 0, 0)
      })
    }
    window.addEventListener('pointermove', mirar, { passive: true })
    window.addEventListener('pointerdown', mirar, { passive: true })
    return () => { window.removeEventListener('pointermove', mirar); window.removeEventListener('pointerdown', mirar); cancelAnimationFrame(cuadro); clearTimeout(vuelta) }
  }, [ref, viva])
}

// Robot del asistente, de cuerpo completo. `soloCabeza`: para un botón pequeño.
// `viva`: se mueve y mira; en el botón se queda quieto para no distraer.
// `cosa`: lo que tiene en la mano o puesto (COSAS). `traje`: el de la temporada
export default function Chiki({ estado = 'reposo', cosa, traje, soloCabeza = false, viva = false, className }) {
  const ref = useRef(null), h = soloCabeza ? null : estado === 'fiesta' ? FIESTA : HERRAMIENTAS[estado], t = TRAJES[traje]
  useMirada(ref, viva && estado !== 'camina' && !h)
  return (
    <svg ref={ref} viewBox={soloCabeza ? '10 0 140 116' : '0 0 160 200'} className={`chiki ${viva ? 'chiki-viva' : ''} ${className || ''}`} data-estado={estado} data-mano={h?.manos || (EN_LA_MANO.has(cosa) ? 'der' : undefined)} aria-hidden="true" focusable="false">
      {h?.fondo}
      <g className="chiki-todo">
      {!soloCabeza && t?.atras}
      {!soloCabeza && <>
        {pierna(66, 'izq', t?.zapato)}{pierna(94, 'der', t?.zapato)}
        {brazo('M48 132L14 99', 12, 'izq', t?.manga, t?.mano)}{brazo('M112 132L146 99', 148, 'der', t?.manga, t?.mano)}
        <g className="chiki-cuerpo">
          <rect x="70" y="98" width="20" height="18" className="fill-slate-500" />
          <path d="M44 158q-3-46 36-46t36 46q0 8-9 8H53q-9 0-9-8z" className="fill-brand-primary" />
          {t?.cuerpo}
          <rect x="62" y="127" width="36" height="25" rx="7" className="fill-brand-accent" /><path d="M75 133.5v12l10-6z" className="fill-orange-300" />
        </g>
        <path className="chiki-onda stroke-brand-primary" d="M8 48q-8 17 0 34M152 48q8 17 0 34" fill="none" strokeWidth="4" strokeLinecap="round" />
        {estado === 'cansado' && <path className="chiki-gota fill-sky-400" d="M134 26q7 9 0 14-7-5 0-14z" />}
        {estado === 'duerme' && <path className="chiki-zeta stroke-slate-400" d="M138 26h12l-12 13h12M126 8h8l-8 9h8" fill="none" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />}
      </>}
      <g className="chiki-cabeza">
        <rect x="30" y="20" width="100" height="84" rx="38" className="fill-slate-50 stroke-slate-400" strokeWidth="2.5" />
        <rect x="40" y="36" width="80" height="54" rx="25" className="fill-brand-accent" />
        <path d="M26 58Q26 6 80 6T134 58" fill="none" className="stroke-brand-primary" strokeWidth="6" />
        <rect x="16" y="50" width="18" height="30" rx="8" className="fill-brand-primary" /><rect x="126" y="50" width="18" height="30" rx="8" className="fill-brand-primary" />
        <path d="M26 80Q28 106 56 107" fill="none" className="stroke-slate-400" strokeWidth="4" strokeLinecap="round" /><circle cx="59" cy="107" r="5" className="fill-slate-400" />
        {t?.cabeza}
        <g className="chiki-mirada fill-orange-300">{(h && (CARAS_TRABAJO[h.cara] || CARAS[h.cara])) || CARAS[estado] || CARAS.reposo}</g>
        {cosa === 'gafas' && COSAS.gafas}
      </g>
      {h && <g className="chiki-util">{h.dibujo}</g>}
      {!soloCabeza && !h && cosa && cosa !== 'gafas' && <g className="chiki-cosa">{COSAS[cosa]}</g>}
      </g>
    </svg>
  )
}
