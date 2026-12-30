// Las herramientas de Chiki, dibujadas en su mismo lienzo (0 0 160 200, los pies
// en y=194). La mano derecha levantada queda en (148, 97) y la izquierda en
// (12, 97). El movimiento está en chiki.css, por data-estado; los nombres, en
// animo.js. `cara`: con qué cara la usa. `manos`: cuáles levanta ('der', 'izq' o 'dos'). Las de TI y NOC, en tiChiki.jsx.
import { TI } from './tiChiki'

const T = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' }
const palo = (d, clase = 'stroke-amber-700', ancho = 6) => <path d={d} {...T} className={clase} strokeWidth={ancho} />
const nota = (x, y, i) => <g key={i} className="chiki-nota" style={{ animationDelay: `${i * 0.45}s` }}><circle cx={x} cy={y} r="5" className="fill-brand-primary" /><path d={`M${x + 5} ${y}v-17l8 3`} {...T} className="stroke-brand-primary" strokeWidth="3" /></g>
const billete = (giro) => <g key={giro} transform={`rotate(${giro} 148 100)`}><rect x="137" y="62" width="22" height="38" rx="3" className="fill-emerald-400 stroke-emerald-700" strokeWidth="2.5" /><circle cx="148" cy="81" r="5.5" className="fill-emerald-100" /></g>

export const HERRAMIENTAS = {
  ...TI,
  martilla: { cara: 'concentrado', manos: 'der', dibujo: <>
    <rect x="177" y="108" width="20" height="86" rx="3" className="fill-amber-600" /><path d="M187 95v14M181 95h12" {...T} className="stroke-slate-500" strokeWidth="4" />
    <path className="chiki-chispa stroke-amber-400" d="M200 90l9-7M202 99h10M176 84l-5-8" {...T} strokeWidth="3.5" />
    <g className="chiki-gira-mano chiki-martillo">{palo('M148 108V56')}<rect x="131" y="42" width="36" height="17" rx="4" className="fill-slate-500" /></g>
  </> },
  aprieta: { cara: 'concentrado', manos: 'der', dibujo: <>
    <g className="chiki-engrane"><circle cx="190" cy="97" r="17" {...T} className="stroke-slate-500" strokeWidth="9" strokeDasharray="8.9 8.9" /><circle cx="190" cy="97" r="13" className="fill-slate-400" /><circle cx="190" cy="97" r="5" className="fill-white" /></g>
    <g className="chiki-llave">{palo('M146 97h28', 'stroke-sky-600', 8)}<path d="M172 88a10 10 0 1 0 0 18" {...T} className="stroke-sky-600" strokeWidth="6" /></g>
  </> },
  pinta: { cara: 'silba', manos: 'der', dibujo: <>
    <rect className="chiki-pintura fill-sky-400" x="131" y="0" width="36" height="78" rx="4" />
    <g className="chiki-rodillo">{palo('M148 104V66')}<rect x="128" y="50" width="42" height="17" rx="6" className="fill-orange-300 stroke-brand-primary" strokeWidth="3" /></g>
  </> },
  barre: { cara: 'silba', manos: 'der', dibujo: <>
    {[0, 1, 2].map(i => <circle key={i} className="chiki-polvo fill-slate-300" style={{ animationDelay: `${i * 0.25}s` }} cx={184 + i * 7} cy={188 - i * 4} r={4 - i * 0.7} />)}
    <g className="chiki-gira-mano chiki-escoba">{palo('M146 60L160 168')}<path d="M151 166l20-3 6 28q-17 6-31 3z" className="fill-amber-300 stroke-amber-600" strokeWidth="3" strokeLinejoin="round" /></g>
  </> },
  busca: { cara: 'curioso', manos: 'der', dibujo: <g className="chiki-lupa">{palo('M148 100L140 78', 'stroke-slate-600', 7)}<circle cx="134" cy="60" r="20" className="fill-sky-200/50 stroke-slate-600" strokeWidth="5" /><path d="M123 55q4-8 11-8" {...T} className="stroke-white" strokeWidth="3.5" /></g> },
  llama: { cara: 'habla', manos: 'der', dibujo: <g><rect x="139" y="56" width="18" height="36" rx="4" className="fill-slate-700 stroke-slate-400" strokeWidth="2.5" /><rect x="142" y="61" width="12" height="23" rx="1.5" className="fill-emerald-300" /><path className="chiki-senal stroke-emerald-500" d="M164 62q6 9 0 18M171 56q10 15 0 30" {...T} strokeWidth="3.5" /></g> },
  cuenta: { cara: 'orgulloso', manos: 'der', dibujo: <g className="chiki-gira-mano chiki-billetes">{[-24, 0, 24].map(billete)}</g> },
  calcula: { cara: 'concentrado', manos: 'der', dibujo: <g><rect x="131" y="56" width="34" height="48" rx="5" className="fill-slate-700 stroke-slate-400" strokeWidth="2.5" /><rect x="136" y="61" width="24" height="11" rx="2" className="fill-lime-200" />{[0, 1, 2, 3, 4, 5].map(i => <circle key={i} className={i % 2 ? 'chiki-tecla fill-orange-300' : 'fill-slate-300'} cx={139 + (i % 3) * 9} cy={81 + Math.floor(i / 3) * 11} r="3.2" />)}</g> },
  cafe: { cara: 'bien', manos: 'der', dibujo: <g><path className="chiki-vapor stroke-slate-400" d="M142 72q-4-6 0-12M153 72q-4-6 0-12" {...T} strokeWidth="3" /><path d="M158 85h6q6 6 0 13h-6" {...T} className="stroke-brand-dark" strokeWidth="4" /><path d="M135 79h25v17q0 9-9 9h-7q-9 0-9-9z" className="fill-orange-300 stroke-brand-dark" strokeWidth="3" /></g> },
  riega: { cara: 'bien', manos: 'der', dibujo: <>
    {palo('M197 194v-32', 'stroke-emerald-600', 5)}<path d="M197 182q-13-1-15-12 13 0 15 12z" className="fill-emerald-500" /><g className="chiki-flor">{[0, 72, 144, 216, 288].map(g => <circle key={g} cx="197" cy="149" r="7" className="fill-pink-400" transform={`rotate(${g} 197 157)`} />)}<circle cx="197" cy="157" r="6" className="fill-amber-300" /></g>
    <path className="chiki-agua stroke-sky-400" d="M187 108l3 12M194 110l3 12M187 126l3 10" {...T} strokeWidth="3.5" />
    <g transform="rotate(16 148 97)"><path d="M136 88h28v22h-28zM164 104l20-12M140 88q10-16 20 0" className="fill-sky-500 stroke-sky-700" strokeWidth="3.5" strokeLinejoin="round" /></g>
  </> },
  escribe: { cara: 'concentrado', dibujo: <g className="chiki-portatil"><rect x="48" y="126" width="64" height="38" rx="4" className="fill-slate-600 stroke-slate-400" strokeWidth="3" /><circle cx="80" cy="145" r="6" className="fill-orange-300" /><path d="M40 167h80" {...T} className="stroke-slate-400" strokeWidth="7" /></g> },
  lee: { cara: 'curioso', dibujo: <g><path d="M80 132q-16-10-36-5v34q20-5 36 5 16-10 36-5v-34q-20-5-36 5z" className="fill-white stroke-brand-dark" strokeWidth="4" strokeLinejoin="round" /><path d="M80 132v34M52 137q9-2 19 2M52 147q9-2 19 2M89 139q10-4 19-2M89 149q10-4 19-2" {...T} className="stroke-slate-400" strokeWidth="2.5" /><path className="chiki-hoja fill-orange-100 stroke-slate-400" d="M80 132q16-10 32-5v34q-16-5-32 5z" strokeWidth="2" /></g> },
  carga: { cara: 'esfuerzo', dibujo: <g className="chiki-caja"><rect x="40" y="114" width="80" height="52" rx="4" className="fill-amber-400 stroke-amber-700" strokeWidth="3.5" /><path d="M72 114h16v20H72z" className="fill-amber-200" /><path d="M52 156h18" {...T} className="stroke-amber-700" strokeWidth="3.5" /></g> },
  toca: { cara: 'silba', dibujo: <>{[[132, 60], [150, 78], [22, 62]].map(([x, y], i) => nota(x, y, i))}<g className="chiki-guitarra">{palo('M92 142L146 112', 'stroke-amber-800', 8)}<circle cx="86" cy="146" r="15" className="fill-amber-500 stroke-amber-800" strokeWidth="3" /><circle cx="66" cy="154" r="19" className="fill-amber-500 stroke-amber-800" strokeWidth="3" /><circle cx="78" cy="149" r="6" className="fill-amber-900" />{palo('M62 156L140 114', 'stroke-amber-100', 1.8)}</g></> },
  pesas: { cara: 'esfuerzo', manos: 'dos', dibujo: <g>{palo('M-6 94H166', 'stroke-slate-500', 5)}{[-14, 158].map(x => <g key={x}><rect x={x} y="72" width="16" height="44" rx="5" className="fill-slate-700" /></g>)}</g> },
  salta: { cara: 'bien', manos: 'dos', dibujo: <path className="chiki-cuerda stroke-brand-primary" d="M12 97Q80 305 148 97" {...T} strokeWidth="4.5" /> },
  // La cuerda baja del techo y no sube con él
  escala: { cara: 'esfuerzo', manos: 'dos', fondo: <path d="M80-1300V194" {...T} className="stroke-amber-600" strokeWidth="6" strokeDasharray="12 5" />, dibujo: null },
}

const LINEA = { ...T, className: 'stroke-orange-300', strokeWidth: 4 }
const corazon = (x) => <path className="chiki-corazon fill-rose-400" d={`M${x} 67q-14-9-9-17 5-5 9 2 4-7 9-2 5 8-9 17z`} />
const ojos = (y = 49, alto = 16) => <g className="chiki-ojos"><rect x="54" y={y} width="9" height={alto} rx="4.5" /><rect x="97" y={y} width="9" height={alto} rx="4.5" /></g>

export const EMOCIONES = {
  enamorado: <>{corazon(60)}{corazon(100)}<path d="M70 75q10 9 20 0" {...LINEA} /></>,
  sorprendido: <><circle cx="60" cy="56" r="10" /><circle cx="100" cy="56" r="10" /><circle cx="60" cy="56" r="4" className="fill-brand-accent" /><circle cx="100" cy="56" r="4" className="fill-brand-accent" /><ellipse cx="80" cy="78" rx="6" ry="8" /></>,
  risa: <><path d="M52 50l13 7-13 7M108 50l-13 7 13 7" {...LINEA} /><path className="chiki-boca" d="M67 71h26q-2 15-13 15T67 71z" /></>,
  orgulloso: <><path d="M52 58q8-9 16 0" {...LINEA} /><rect x="96" y="49" width="9" height="15" rx="4.5" /><path d="M69 77q14 6 22-5" {...LINEA} /></>,
  triste: <><path d="M51 53l14-5M109 53l-14-5M70 80q10-9 20 0" {...LINEA} /><circle cx="60" cy="61" r="5.5" /><circle cx="100" cy="61" r="5.5" /><path className="chiki-lagrima fill-sky-400" d="M104 68q6 8 0 11-6-3 0-11z" /></>,
  nervioso: <><circle cx="60" cy="56" r="8" /><circle cx="100" cy="56" r="8" /><circle cx="63" cy="56" r="3" className="fill-brand-accent" /><circle cx="97" cy="56" r="3" className="fill-brand-accent" /><path d="M67 77l5-4 5 4 6-4 5 4 5-4" {...LINEA} strokeWidth={3.5} /></>,
  curioso: <><path d="M52 45q8-6 16-2" {...LINEA} strokeWidth={3.5} /><circle cx="60" cy="58" r="8" /><rect x="96" y="52" width="9" height="12" rx="4.5" /><path d="M74 77h11" {...LINEA} /></>,
}
// Caras que solo salen con una herramienta en la mano
export const CARAS_TRABAJO = {
  concentrado: <><path d="M52 47l14 4M108 47l-14 4" {...LINEA} />{ojos(54, 11)}<path d="M73 76h14" {...LINEA} /></>,
  silba: <><path d="M52 58q8-8 16 0M92 58q8-8 16 0" {...LINEA} /><circle cx="80" cy="76" r="5" /></>,
  esfuerzo: <><path d="M52 50l13 7-13 7M108 50l-13 7 13 7" {...LINEA} /><path d="M69 77h22" {...LINEA} strokeWidth={6} /></>,
}
