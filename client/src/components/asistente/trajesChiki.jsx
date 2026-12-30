// La ropa de Chiki por temporada, en su mismo lienzo (0 0 160 200). Dibujos
// propios. `cabeza` va sobre los audífonos (de y=8 hacia arriba) sin tapar la
// pantalla de la cara, que va de y=36 a y=90; `cuerpo`, sobre el tronco y debajo de
// su pantalla del pecho; `atras`, detrás de todo. `manga`, `mano` y `zapato`: colores.
const T = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' }
const TRONCO = 'M44 158q-3-46 36-46t36 46q0 8-9 8H53q-9 0-9-8z'
const tronco = (clase) => <path d={TRONCO} className={clase} />
const corazon = (x, y, k = 1, clase = 'fill-rose-500') => <path transform={`translate(${x} ${y}) scale(${k})`} d="M0 9Q-13 0-9-7-4-12 0-5 4-12 9-7 13 0 0 9z" className={clase} />
const flor = (x, y, clase) => <g key={`${x}${y}`} transform={`translate(${x} ${y})`}>{[0, 72, 144, 216, 288].map(g => <circle key={g} cx="0" cy="-4" r="3" transform={`rotate(${g})`} className={clase} />)}<circle r="2.2" className="fill-amber-300" /></g>
const capa = (clase) => <path d="M50 118Q26 150 24 188q14-7 28 0 14-7 28 0 14-7 28 0 14-7 28 0-2-38-26-70z" className={clase} />

export const TRAJES = {
  navidad: {
    manga: 'stroke-red-600', mano: 'fill-slate-50 stroke-slate-300', zapato: 'fill-slate-800',
    cabeza: <>
      <path d="M126 10Q120-32 80-31 40-30 22 12l22 2z" className="fill-red-600" /><path d="M62-20Q42-10 34 10" {...T} className="stroke-red-800" strokeWidth="3" />
      <circle cx="22" cy="16" r="10" className="fill-white stroke-slate-300" strokeWidth="2" />
      <rect x="32" y="0" width="98" height="18" rx="9" className="fill-white stroke-slate-300" strokeWidth="2" />
      <path d="M35 80Q30 114 58 119q6 9 22 9t22-9q28-5 23-39-5 13-20 12-13-3-25 2-12-5-25-2-15 1-20-12z" className="fill-white stroke-slate-300" strokeWidth="2" strokeLinejoin="round" />
    </>,
    cuerpo: <>{tronco('fill-red-600')}<path d="M44 134h72v11H44z" className="fill-slate-800" /><rect x="58" y="123" width="44" height="33" rx="8" className="fill-amber-400" /><rect x="41" y="156" width="78" height="11" rx="5.5" className="fill-white stroke-slate-300" strokeWidth="1.5" /></>,
  },
  anionuevo: {
    manga: 'stroke-slate-800', mano: 'fill-white stroke-slate-300', zapato: 'fill-slate-800',
    cabeza: <><path d="M54 10L82-30l24 40z" className="fill-violet-600" /><path d="M66-8l27-4M59 3l40-5" {...T} className="stroke-amber-300" strokeWidth="4.5" /><path d="M52 11q28-9 56 0" {...T} className="stroke-amber-400" strokeWidth="6" /><circle cx="82" cy="-30" r="7" className="fill-amber-300" /></>,
    cuerpo: <>{tronco('fill-slate-800')}<path d="M64 113l16 24 16-24q-16-3-32 0z" className="fill-white" /><path d="M80 120l-13-7v14zM80 120l13-7v14z" className="fill-amber-400" /><circle cx="80" cy="120" r="3.5" className="fill-amber-500" /></>,
  },
  reyes: {
    manga: 'stroke-violet-700', mano: 'fill-amber-300', zapato: 'fill-violet-700',
    atras: capa('fill-violet-700'),
    cabeza: <><path d="M44 12l-6-30 20 13L80-26l22 21 20-13-6 30q-36-9-72 0z" className="fill-amber-400 stroke-amber-600" strokeWidth="2.5" strokeLinejoin="round" /><circle cx="80" cy="-2" r="5" className="fill-rose-500" /><circle cx="59" cy="2" r="3.5" className="fill-sky-500" /><circle cx="101" cy="2" r="3.5" className="fill-emerald-500" /></>,
    cuerpo: <>{tronco('fill-violet-600')}<path d="M52 122q28 16 56 0" {...T} className="stroke-white" strokeWidth="11" /><path d="M60 125v3M72 129v3M88 129v3M100 125v3" {...T} className="stroke-slate-700" strokeWidth="2.5" /></>,
  },
  carnaval: {
    manga: 'stroke-emerald-500', mano: 'fill-amber-300', zapato: 'fill-violet-600',
    cabeza: <>
      <path d="M40 14Q34-22 6-10q18 6 20 26z" className="fill-emerald-500" /><path d="M120 14q6-36 34-24-18 6-20 26z" className="fill-rose-500" /><path d="M40 14Q56-34 80-30q24-4 40 44-40-12-80 0z" className="fill-amber-400" /><path d="M80-30q-22 10-20 40 20-4 40 0 2-30-20-40z" className="fill-violet-600" />
      {[[6, -9], [80, -30], [154, -9]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="6" className="fill-amber-300 stroke-amber-600" strokeWidth="2" />)}
      <path d="M38 14q42-13 84 0" {...T} className="stroke-rose-500" strokeWidth="6" />
    </>,
    cuerpo: <>{tronco('fill-amber-400')}<path d="M80 112q-36 0-36 46 0 8 9 8h27z" className="fill-rose-500" /><path d="M46 140l9-10 5 14-7 12zM114 140l-9-10-5 14 7 12z" className="fill-emerald-500" /><path d="M52 116l8 10 8-10 12 12 12-12 8 10 8-10" {...T} className="stroke-violet-600" strokeWidth="6" /></>,
  },
  enamorados: {
    zapato: 'fill-rose-500', manga: 'stroke-rose-300', mano: 'fill-rose-500',
    cabeza: <><path d="M58 7L46-12M102 7l12-19" {...T} className="stroke-slate-500" strokeWidth="3" />{corazon(44, -17, 1.15)}{corazon(116, -17, 1.15)}<path d="M34 28Q46 5 80 5t46 23" {...T} className="stroke-rose-500" strokeWidth="7" /></>,
    cuerpo: <>{tronco('fill-rose-400')}{corazon(54, 152, 0.6, 'fill-white')}{corazon(106, 152, 0.6, 'fill-white')}{corazon(80, 120, 0.7, 'fill-white')}</>,
  },
  lluvias: {
    manga: 'stroke-yellow-400', mano: 'fill-slate-50 stroke-slate-300', zapato: 'fill-emerald-600',
    cabeza: <><path d="M46 8Q50-26 80-26t34 34z" className="fill-yellow-400" /><path d="M80-26V4M62-20Q56-8 55 5M98-20q6 12 7 25" {...T} className="stroke-yellow-600" strokeWidth="2" /><path d="M20 20Q34 0 80 0t60 20q-28-7-60-7t-60 7z" className="fill-yellow-400 stroke-yellow-600" strokeWidth="2.5" strokeLinejoin="round" /></>,
    cuerpo: <>{tronco('fill-yellow-400')}<path d="M80 113v53M44 160h72" {...T} className="stroke-yellow-600" strokeWidth="2.5" /><path d="M58 115l22 10 22-10" {...T} className="stroke-yellow-600" strokeWidth="4" /></>,
  },
  vacaciones: {
    manga: 'stroke-sky-400', zapato: 'fill-amber-700',
    cabeza: <><path d="M48 6q0-32 32-32t32 32z" className="fill-amber-200 stroke-amber-500" strokeWidth="2" /><path d="M47 0q33-9 66 0v9H47z" className="fill-brand-primary" /><path d="M14 14Q34 2 80 2t66 12q-30 5-66 5t-66-5z" className="fill-amber-200 stroke-amber-500" strokeWidth="2.5" strokeLinejoin="round" /><path d="M56-13h48" {...T} className="stroke-slate-700" strokeWidth="3" /><path d="M57-14h20v5q0 8-10 8t-10-8zM83-14h20v5q0 8-10 8t-10-8z" className="fill-slate-700" /></>,
    cuerpo: <>{tronco('fill-sky-400')}{flor(53, 150, 'fill-white')}{flor(107, 146, 'fill-pink-300')}{flor(66, 121, 'fill-pink-300')}{flor(96, 120, 'fill-white')}{flor(72, 160, 'fill-white')}{flor(94, 160, 'fill-pink-300')}</>,
  },
  patria: {
    zapato: 'fill-slate-800', manga: 'stroke-yellow-400', mano: 'fill-red-600',
    // Sombrero vueltiao
    cabeza: <><path d="M50 8q-2-34 14-34 8 6 16 6t16-6q16 0 14 34z" className="fill-amber-50 stroke-slate-700" strokeWidth="2" /><path d="M50-2h60M52-12h56" {...T} className="stroke-slate-800" strokeWidth="4" strokeDasharray="7 4" /><path d="M10 6q24-4 70-4t70 4q-8 14-70 14T10 6z" className="fill-amber-50 stroke-slate-700" strokeWidth="2" strokeLinejoin="round" /><path d="M20 10q26 5 60 5t60-5" {...T} className="stroke-slate-800" strokeWidth="3.5" strokeDasharray="8 4" /></>,
    cuerpo: <>{tronco('fill-yellow-400')}<path d="M44.6 146h70.8q.6 5 .6 9H44q0-4 .6-9z" className="fill-blue-700" /><path d="M44 155h72v3q0 8-9 8H53q-9 0-9-8z" className="fill-red-600" /></>,
  },
  cometas: {
    manga: 'stroke-sky-600', zapato: 'fill-sky-600',
    atras: <g className="chiki-cometa"><path d="M6-2Q-4 60 26 128" {...T} className="stroke-slate-400" strokeWidth="2" /><path d="M6-40L26-20 6 8-14-20z" className="fill-rose-500" /><path d="M6-40L26-20H6z" className="fill-amber-400" /><path d="M6-20v28L-14-20z" className="fill-sky-500" /><path d="M6 8q-9 8 0 15t-2 13" {...T} className="stroke-violet-500" strokeWidth="4" /></g>,
    cabeza: <><path d="M36 14Q38-22 80-22t44 36q-44-13-88 0z" className="fill-sky-600" /><path d="M80-22V6" {...T} className="stroke-sky-800" strokeWidth="2" /><circle cx="80" cy="-22" r="4.5" className="fill-brand-primary" /><path d="M100 8q38-6 50 8-24 7-50 1z" className="fill-brand-primary" /></>,
    cuerpo: <>{tronco('fill-sky-500')}<path d="M44 158q0-6 1-10h70q1 4 1 10 0 8-9 8H53q-9 0-9-8z" className="fill-sky-700" /></>,
  },
  halloween: {
    manga: 'stroke-violet-900', mano: 'fill-lime-400', zapato: 'fill-violet-900',
    atras: capa('fill-violet-950'),
    cabeza: <><path d="M46 8Q64-10 66-24q14-14 42-4-12 0-12 8 4 14 18 28z" className="fill-violet-900" /><path d="M50 1q30-9 59 0l5 9H45z" className="fill-brand-primary" /><rect x="72" y="-4" width="16" height="13" rx="2" {...T} className="stroke-amber-300" strokeWidth="3.5" /><path d="M12 14Q36 3 80 3t68 11q-32 7-68 7t-68-7z" className="fill-violet-900" /></>,
    cuerpo: <>{tronco('fill-orange-500')}<path d="M62 113Q50 136 60 166M98 113q12 23 2 53" {...T} className="stroke-orange-700" strokeWidth="2.5" /><path d="M56 114l24 10 24-10-6 14-18-3-18 3z" className="fill-violet-900" /></>,
  },
}
