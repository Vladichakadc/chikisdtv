import './chiki.css'

const LINEA = { fill: 'none', className: 'stroke-orange-300', strokeWidth: 4, strokeLinecap: 'round', strokeLinejoin: 'round' }
const ojos = (y, alto) => <g className="chiki-ojos"><rect x="54" y={y} width="9" height={alto} rx="4.5" /><rect x="97" y={y} width="9" height={alto} rx="4.5" /></g>

const CARAS = {
  reposo: <>{ojos(49, 16)}<path d="M71 74q9 7 18 0" {...LINEA} /></>,
  oye: <><circle cx="60" cy="57" r="9" /><circle cx="100" cy="57" r="9" /><circle cx="63" cy="54" r="3" className="fill-brand-accent" /><circle cx="103" cy="54" r="3" className="fill-brand-accent" /><circle cx="80" cy="77" r="3.5" /></>,
  piensa: <><rect x="55" y="45" width="9" height="12" rx="4.5" /><rect x="96" y="45" width="9" height="12" rx="4.5" />{[67, 80, 93].map(x => <circle key={x} className="chiki-punto" cx={x} cy="74" r="4" />)}</>,
  habla: <>{ojos(46, 16)}<ellipse className="chiki-boca" cx="80" cy="76" rx="11" ry="7" /></>,
  bien: <path d="M52 60q8-12 16 0M92 60q8-12 16 0M67 71q13 14 26 0" {...LINEA} />,
  alerta: <><path d="M52 46l14 5M108 46l-14 5M71 78h18" {...LINEA} /><circle cx="61" cy="61" r="5.5" /><circle cx="99" cy="61" r="5.5" /></>,
}

// Robot del asistente. `soloCabeza`: para el botón, donde el cuerpo no se ve.
export default function Chiki({ estado = 'reposo', soloCabeza = false, className }) {
  return (
    <svg viewBox={soloCabeza ? '10 0 140 116' : '0 0 160 150'} className={`chiki ${className || ''}`} data-estado={estado} aria-hidden="true" focusable="false">
      {!soloCabeza && <>
        <path d="M44 148q0-36 36-36t36 36z" className="fill-brand-primary" />
        <rect x="70" y="98" width="20" height="18" className="fill-slate-500" />
        <path className="chiki-onda stroke-brand-primary" d="M8 48q-8 17 0 34M152 48q8 17 0 34" fill="none" strokeWidth="4" strokeLinecap="round" />
      </>}
      <g className="chiki-cabeza">
        <rect x="30" y="20" width="100" height="84" rx="38" className="fill-slate-50 stroke-slate-400" strokeWidth="2.5" />
        <rect x="40" y="36" width="80" height="54" rx="25" className="fill-brand-accent" />
        <path d="M26 58Q26 6 80 6T134 58" fill="none" className="stroke-brand-primary" strokeWidth="6" />
        <rect x="16" y="50" width="18" height="30" rx="8" className="fill-brand-primary" /><rect x="126" y="50" width="18" height="30" rx="8" className="fill-brand-primary" />
        <path d="M26 80Q28 106 56 107" fill="none" className="stroke-slate-400" strokeWidth="4" strokeLinecap="round" /><circle cx="59" cy="107" r="5" className="fill-slate-400" />
        <g className="fill-orange-300">{CARAS[estado] || CARAS.reposo}</g>
      </g>
    </svg>
  )
}
