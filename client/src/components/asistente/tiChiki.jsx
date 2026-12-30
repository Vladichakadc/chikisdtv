// Chiki de ingeniero: herramientas de TI y del centro de operaciones (NOC), en
// su mismo lienzo (0 0 160 200, pies en y=194; mano derecha levantada en 148,97 e
// izquierda en 12,97). El movimiento está en chiki.css; los nombres, en animo.js.
const T = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' }
const luz = (x, y, i, clase = 'fill-emerald-400') => <circle key={`${x}${y}`} className={`chiki-led ${clase}`} style={{ animationDelay: `${(i * 0.37) % 1.4}s` }} cx={x} cy={y} r="2.4" />
// Conector RJ45, con el cable saliendo por abajo
const rj45 = (x, y) => <g><rect x={x - 8} y={y - 24} width="16" height="20" rx="2" className="fill-sky-100 stroke-slate-500" strokeWidth="2" /><path d={`M${x - 4.5} ${y - 22}v7M${x} ${y - 22}v7M${x + 4.5} ${y - 22}v7`} {...T} className="stroke-amber-500" strokeWidth="2" /><rect x={x - 5} y={y - 6} width="10" height="9" rx="2" className="fill-sky-600" /></g>

export const TI = {
  // Mira la pantalla del NOC: la gráfica corre y los equipos titilan
  monitorea: { cara: 'concentrado', manos: 'der', dibujo: <>
    <path d="M196 140v48M180 192h32" {...T} className="stroke-slate-500" strokeWidth="6" />
    <rect x="160" y="82" width="72" height="58" rx="6" className="fill-brand-accent stroke-slate-400" strokeWidth="3" />
    <path d="M168 98h56M168 110h56" {...T} className="stroke-slate-600" strokeWidth="1.5" />
    <path className="chiki-traza stroke-emerald-400" d="M168 112h10l5-14 7 22 6-13 5 5h23" {...T} strokeWidth="3" pathLength="100" />
    {[0, 1, 2, 3, 4, 5].map(i => luz(171 + i * 10, 131, i, i === 4 ? 'fill-amber-400' : 'fill-emerald-400'))}
  </> },
  // Consola de comandos
  consola: { cara: 'concentrado', dibujo: <g className="chiki-portatil">
    <rect x="36" y="118" width="88" height="52" rx="5" className="fill-slate-900 stroke-slate-400" strokeWidth="3" /><path d="M37 128h86" className="stroke-slate-600" strokeWidth="2" />
    {['fill-red-400', 'fill-amber-400', 'fill-emerald-400'].map((c, i) => <circle key={c} cx={43 + i * 6} cy="123" r="1.8" className={c} />)}
    <path d="M43 135l4 3.5-4 3.5" {...T} className="stroke-emerald-400" strokeWidth="2.2" />
    {['M52 138.5h34', 'M43 148h52', 'M43 156h28'].map((d, i) => <path key={d} className="chiki-comando stroke-emerald-400" style={{ animationDelay: `${i * 0.7}s` }} d={d} {...T} strokeWidth="2.6" pathLength="100" />)}
    <rect className="chiki-tecla fill-emerald-300" x="77" y="152.5" width="5" height="7" />
    <circle cx="42" cy="171" r="8" className="fill-brand-primary" /><circle cx="118" cy="171" r="8" className="fill-brand-primary" />
  </g> },
  // Rack de servidores: le conecta un cable
  servidor: { cara: 'concentrado', manos: 'der', dibujo: <>
    <rect x="176" y="66" width="48" height="128" rx="4" className="fill-slate-700 stroke-slate-500" strokeWidth="3" />
    {[0, 1, 2, 3, 4].map(i => <g key={i}><rect x="181" y={73 + i * 23} width="38" height="18" rx="2" className="fill-slate-900" /><path d={`M200 ${79 + i * 23}h14M200 ${85 + i * 23}h14`} className="stroke-slate-600" strokeWidth="2" />{luz(186, 82 + i * 23, i)}{luz(193, 82 + i * 23, i + 2, i === 3 ? 'fill-amber-400' : 'fill-sky-400')}</g>)}
    <g className="chiki-enchufa"><path d="M148 97q4 34 14 20t14-12" {...T} className="stroke-sky-500" strokeWidth="4" /><rect x="172" y="100" width="12" height="9" rx="2" className="fill-sky-100 stroke-slate-500" strokeWidth="2" /></g>
  </> },
  // Cable de red: por él pasan los datos de una mano a la otra
  conecta: { cara: 'curioso', manos: 'dos', dibujo: <>
    <path d="M12 100Q80 226 148 100" {...T} className="stroke-sky-600" strokeWidth="6" /><path className="chiki-datos stroke-sky-200" d="M12 100Q80 226 148 100" {...T} strokeWidth="3" strokeDasharray="4 16" />
    {rj45(12, 96)}{rj45(148, 96)}
  </> },
  // Mide la señal del wifi
  antena: { cara: 'curioso', manos: 'der', dibujo: <>
    <rect x="130" y="80" width="40" height="17" rx="5" className="fill-slate-700 stroke-slate-400" strokeWidth="2.5" /><path d="M136 80V54M164 80V54" {...T} className="stroke-slate-600" strokeWidth="5" />
    {[138, 145, 152].map((x, i) => luz(x, 88.5, i))}
    {['M143 50q7-8 14 0', 'M136 42q14-15 28 0', 'M129 34q21-22 42 0'].map((d, i) => <path key={d} className="chiki-senal stroke-emerald-500" style={{ animationDelay: `${i * 0.22}s` }} d={d} {...T} strokeWidth="4.5" />)}
  </> },
  // Atiende al cliente con la diadema puesta
  atiende: { cara: 'habla', manos: 'izq', dibujo: <>
    <path d="M144 26h52q9 0 9 9v24q0 9-9 9h-34l-14 13 1-14q-14-1-14-9V35q0-9 9-9z" className="fill-white stroke-slate-500" strokeWidth="3" strokeLinejoin="round" />
    {[152, 169, 186].map((x, i) => <circle key={x} className="chiki-tecla fill-brand-primary" style={{ animationDelay: `${i * 0.2}s` }} cx={x} cy="47" r="4.5" />)}
  </> },
  // El tiquete del caso: marca cada paso revisado
  tiquete: { cara: 'concentrado', manos: 'der', dibujo: <g>
    <rect x="128" y="30" width="54" height="68" rx="5" className="fill-white stroke-slate-500" strokeWidth="3.5" /><path d="M128 44v-9q0-5 5-5h44q5 0 5 5v9z" className="fill-brand-primary" /><path d="M136 37h20" {...T} className="stroke-white" strokeWidth="3" />
    {[54, 69, 84].map((y, i) => <g key={y}><path d={`M153 ${y}h21`} {...T} className="stroke-slate-300" strokeWidth="4" /><path className="chiki-visto stroke-emerald-500" style={{ animationDelay: `${0.4 + i * 0.9}s` }} d={`M136 ${y}l4 4 7-8`} {...T} strokeWidth="4" pathLength="100" /></g>)}
  </g> },
  // Desconectar, esperar y volver a conectar
  reinicia: { cara: 'esfuerzo', manos: 'der', dibujo: <>
    <rect x="196" y="76" width="30" height="42" rx="6" className="fill-white stroke-slate-500" strokeWidth="3" /><path d="M205 91h6M205 103h6" {...T} className="stroke-slate-700" strokeWidth="4" />
    <circle className="chiki-corriente fill-emerald-400" cx="211" cy="65" r="5" />
    <g className="chiki-enchufe"><path d="M132 97q-16 4-16 30t-26 40" {...T} className="stroke-slate-700" strokeWidth="5" /><path d="M146 84h16q12 0 12 13t-12 13h-16z" className="fill-slate-700" /><path d="M174 91h10M174 103h10" {...T} className="stroke-slate-400" strokeWidth="4" /></g>
  </> },
  // Copia de seguridad en la nube
  respaldo: { cara: 'silba', manos: 'der', dibujo: <>
    <path d="M128 60q-15-1-14-15t15-14q5-17 22-15 15 2 17 16 15-1 16 13t-14 15z" className="fill-sky-100 stroke-sky-500" strokeWidth="3.5" strokeLinejoin="round" />
    <g className="chiki-sube"><path d="M148 54V34M139 42l9-9 9 9" {...T} className="stroke-sky-600" strokeWidth="5" /></g>
    <rect x="130" y="76" width="36" height="22" rx="4" className="fill-slate-600 stroke-slate-400" strokeWidth="2.5" /><path d="M137 87h12" {...T} className="stroke-slate-300" strokeWidth="3" />{luz(158, 87, 1)}
  </> },
  // Seguridad: el escudo con candado
  escudo: { cara: 'orgulloso', manos: 'der', dibujo: <g transform="translate(14 0)"><g className="chiki-escudo">
    <path d="M150 40q14 10 30 10 2 40-30 56-32-16-30-56 16 0 30-10z" className="fill-emerald-500 stroke-emerald-800" strokeWidth="3.5" strokeLinejoin="round" />
    <path d="M142 70v-6q0-8 8-8t8 8v6" {...T} className="stroke-white" strokeWidth="4" /><rect x="138" y="69" width="24" height="18" rx="3.5" className="fill-white" /><circle cx="150" cy="78" r="3" className="fill-emerald-700" />
  </g></g> },
  // Solo con motivo: hay un incidente abierto
  sirena: { cara: 'nervioso', manos: 'der', dibujo: <>
    <g className="chiki-destello"><path d="M172 58l34-20v40z" className="fill-red-400/50" /></g>
    <path d="M132 78V60q0-17 16-17t16 17v18z" className="fill-red-500 stroke-red-700" strokeWidth="3" /><path d="M141 70V60q0-7 6-8" {...T} className="stroke-red-200" strokeWidth="3.5" /><rect x="126" y="77" width="44" height="13" rx="4" className="fill-slate-700" />
    <path className="chiki-senal stroke-red-500" d="M148 34V22M128 38l-8-9M168 38l8-9" {...T} strokeWidth="4.5" />
  </> },
  // Solo con motivo: el caso quedó cerrado
  resuelto: { cara: 'bien', manos: 'der', dibujo: <g className="chiki-listo">
    <circle cx="156" cy="56" r="27" className="fill-emerald-500 stroke-white" strokeWidth="4" /><path className="chiki-visto stroke-white" d="M143 57l9 9 17-19" {...T} strokeWidth="7" pathLength="100" />
  </g> },
}
