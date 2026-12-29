// Imágenes de los pasos de nivel 1. Los aparatos son fotos reales de Wikimedia
// Commons con licencia libre, recortadas: el Fire TV Stick, sus tres controles, el
// cable corto, las entradas HDMI, el router, el TV Box y las pilas. Cada imagen
// lleva el crédito de las fotos que muestra (AUTORES y fotosDe, abajo). Las
// pantallas imitan los menús del Fire TV (el de 2026 y el anterior) y de Android TV:
// son dibujos propios y no capturas, porque las pantallas de Amazon tienen
// derechos de autor. Todas miden 540 × 250 para que salgan parejas.
import CABLE_HDMI from './fotos/cable-hdmi.webp?inline'
import CONTROL_BASICO from './fotos/control-basico.webp?inline'
import CONTROL_FIRE from './fotos/control-fire.webp?inline'
import CONTROL_MICROFONO from './fotos/control-microfono.webp?inline'
import FIRE_STICK from './fotos/fire-tv-stick.webp?inline'
import PILA from './fotos/pila-aaa.webp?inline'
import PUERTOS_HDMI from './fotos/puertos-hdmi.webp?inline'
import ROUTER from './fotos/router.webp?inline'
import TV_BOX from './fotos/tv-box.webp?inline'

const W = 540
const H = 250
const NARANJA = '#f97316'
// Naranja para letras y números: el de la marca no se lee bien sobre blanco
const OSCURO = '#c2410c'
const VERDE = '#047857'
const ROJO = '#dc2626'
const TINTA = '#1e293b'
const GRIS = '#94a3b8'

// ── Piezas ──
const T = ({ x, y, children, t = 15, c = TINTA, b, a = 'middle' }) => <text x={x} y={y} fontSize={t} fill={c} fontWeight={b ? 700 : 500} textAnchor={a}>{children}</text>
const Bien = ({ x, y, r = 15 }) => <g><circle cx={x} cy={y} r={r} fill={VERDE} /><path d={`M${x - r * 0.45} ${y}l${r * 0.33} ${r * 0.35}l${r * 0.6} ${-r * 0.7}`} fill="none" stroke="#fff" strokeWidth={r * 0.2} strokeLinecap="round" strokeLinejoin="round" /></g>
// La X roja solo significa «no lo hagas»; la gris es la de cerrar
const Mal = ({ x, y, r = 15, c = ROJO }) => <g><circle cx={x} cy={y} r={r} fill={c} /><path d={`M${x - r * 0.38} ${y - r * 0.38}l${r * 0.76} ${r * 0.76}m0 ${-r * 0.76}l${-r * 0.76} ${r * 0.76}`} stroke="#fff" strokeWidth={r * 0.22} strokeLinecap="round" /></g>
const Numero = ({ x, y, n }) => <g><circle cx={x} cy={y} r={13} fill={OSCURO} /><T x={x} y={y + 5.5} t={16} c="#fff" b>{n}</T></g>
const Flecha = ({ x, y, largo = 40, giro = 0, c = NARANJA }) => <g transform={`translate(${x} ${y}) rotate(${giro})`}><path d={`M0 0H${largo - 10}`} stroke={c} strokeWidth="7" strokeLinecap="round" /><path d={`M${largo} 0l-17 -12v24z`} fill={c} /></g>
const Tv = ({ x = 110, y = 14, w = 320, h = 186, fondo = '#0f172a', children }) => (
  <g>
    <rect x={x + w / 2 - 50} y={y + h + 8} width="100" height="9" rx="4" fill="#475569" /><rect x={x + w / 2 - 9} y={y + h} width="18" height="14" fill="#475569" />
    <rect x={x - 7} y={y - 7} width={w + 14} height={h + 14} rx="10" fill="#334155" /><rect x={x} y={y} width={w} height={h} rx="4" fill={fondo} />
    {children}
  </g>
)
const Celular = ({ x = 205, y = 5, w = 130, h = 240, children }) => <g><rect x={x} y={y} width={w} height={h} rx="18" fill={TINTA} /><rect x={x + 6} y={y + 12} width={w - 12} height={h - 24} rx="9" fill="#fff" />{children}</g>
const Reloj = ({ x, y, r = 34, texto }) => (
  <g>
    <circle cx={x} cy={y} r={r} fill="#fff" stroke={NARANJA} strokeWidth="6" /><path d={`M${x} ${y - r * 0.55}V${y}l${r * 0.4} ${r * 0.28}`} fill="none" stroke={TINTA} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    {texto && <T x={x} y={y + r + 28} t={19} b>{texto}</T>}
  </g>
)
const Enchufe = ({ x, y }) => <g><rect x={x - 28} y={y - 36} width="56" height="72" rx="9" fill="#fff" stroke={GRIS} strokeWidth="3" /><rect x={x - 12} y={y - 13} width="6" height="22" rx="2" fill={TINTA} /><rect x={x + 6} y={y - 13} width="6" height="22" rx="2" fill={TINTA} /></g>
const Clavija = ({ x, y }) => <g><rect x={x} y={y - 17} width="38" height="34" rx="7" fill={TINTA} /><rect x={x - 14} y={y - 11} width="15" height="5" fill={GRIS} /><rect x={x - 14} y={y + 6} width="15" height="5" fill={GRIS} /></g>
const Equipo = ({ x, y, tipo }) => (tipo === 'router' ? (
  <g><image href={ROUTER} x={x - 52} y={y - 70} width="104" height="97" /><T x={x} y={y + 44}>Router</T></g>
) : tipo === 'box' ? (
  <image href={TV_BOX} x={x - 56} y={y - 36} width="112" height="63" />
) : (
  <image href={FIRE_STICK} x={x - 57} y={y - 19} width="117" height="38" />
))
const Router = Equipo
const Ondas = ({ x, y, giro = 0, c = NARANJA }) => <g transform={`translate(${x} ${y}) rotate(${giro})`} fill="none" stroke={c} strokeWidth="5" strokeLinecap="round">{[14, 28, 42].map(r => <path key={r} d={`M${r * 0.7} ${-r * 0.7}A${r} ${r} 0 0 1 ${r * 0.7} ${r * 0.7}`} />)}</g>
const Play = ({ x, y, r = 24, c = ROJO }) => <g><circle cx={x} cy={y} r={r} fill={c} /><path d={`M${x - r * 0.3} ${y - r * 0.45}v${r * 0.9}l${r * 0.8} ${-r * 0.45}z`} fill="#fff" /></g>
const Tuerca = ({ x, y, r = 11, c = '#fff' }) => <g stroke={c} fill="none"><circle cx={x} cy={y} r={r * 0.62} strokeWidth={r * 0.36} />{[0, 45, 90, 135, 180, 225, 270, 315].map(g => <path key={g} d={`M0 ${-r * 0.78}V${-r * 1.12}`} transform={`translate(${x} ${y}) rotate(${g})`} strokeWidth={r * 0.4} />)}</g>
const Casa = ({ x, y, c = '#fff' }) => <path d={`M${x - 9} ${y + 1}l9 -9l9 9M${x - 6} ${y}v8h12v-8`} fill="none" stroke={c} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />

// Control remoto. `boton` queda resaltado
// Los del Fire TV son fotos: `fire` trae volumen, `microfono` trae micrófono y no
// volumen, y `basico` ninguno de los dos. Dónde queda cada botón en la foto:
const FOTOS_CONTROL = {
  fire: { src: CONTROL_FIRE, ancho: 94, atras: [-22, 154], casa: [6, 154], menu: [34, 154], izquierda: [-25, 98], ok: [5, 98] },
  microfono: { src: CONTROL_MICROFONO, ancho: 64, atras: [-19.5, 107], casa: [-1.3, 107], menu: [17, 107], izquierda: [-21, 68.5], ok: [-1.5, 68.5], r: 9.5, rOk: 17 },
  basico: { src: CONTROL_BASICO, ancho: 84, atras: [-23.5, 92], casa: [0, 92], menu: [23.2, 92], izquierda: [-24.5, 44], ok: [0, 44], r: 11, rOk: 21 },
}
const MandoFoto = ({ x, tipo, botones }) => {
  const f = FOTOS_CONTROL[tipo]
  return (
    <g>
      <image href={f.src} x={x - f.ancho / 2} y="3" width={f.ancho} height="244" />
      {botones.filter(b => f[b]).map(b => <circle key={b} cx={x + f[b][0]} cy={f[b][1]} r={b === 'ok' ? f.rOk || 24 : f.r || 13} fill="none" stroke={NARANJA} strokeWidth="4.5" />)}
    </g>
  )
}
// A qué altura queda la casita, para que la flecha la señale
const alturaCasa = (tipo) => FOTOS_CONTROL[tipo]?.casa[1] ?? 152
function Mando({ x, tipo, boton, botones = [boton] }) {
  if (FOTOS_CONTROL[tipo]) return <MandoFoto x={x} tipo={tipo} botones={botones} />
  const resaltar = (b, cx, cy, r) => botones.includes(b) && <circle cx={cx} cy={cy} r={r} fill="none" stroke={NARANJA} strokeWidth="4" />
  const fila = tipo === 'tv' ? 40 : 152
  return (
    <g>
      <rect x={x - 42} y={6} width="84" height="238" rx="18" fill="#111827" />
      {tipo === 'tv'
        ? <g><rect x={x - 28} y={fila - 13} width="56" height="26" rx="7" fill={boton === 'fuente' ? OSCURO : '#475569'} /><T x={x} y={fila + 5} t={13} c="#fff" b>Source</T></g>
        : <circle cx={x} cy={33} r="10" fill={ROJO} />}
      <circle cx={x} cy={96} r="33" fill="#374151" /><circle cx={x} cy={96} r="15" fill={boton === 'ok' ? NARANJA : '#111827'} />
      <T x={x} y={100} t={11} c="#fff" b>OK</T>
      <path d={`M${x - 5} 73l5 -5l5 5M${x - 5} 119l5 5l5 -5M${x - 23} 91l-5 5l5 5M${x + 23} 91l5 5l-5 5`} fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      {tipo !== 'tv' && <g>
        {[-26, 0, 26].map(d => <circle key={d} cx={x + d} cy={152} r="11.5" fill={botones.includes(['atras', 'casa', 'menu'][d / 26 + 1]) ? OSCURO : '#374151'} />)}
        <path d={`M${x - 21} 157v-1.5q0 -4 -4 -4h-6m3 -3.5l-3.5 3.5l3.5 3.5`} fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /><g transform={`translate(${x} 152) scale(.72)`}><Casa x={0} y={0} /></g>
        <path d={`M${x + 21} 148h10M${x + 21} 152h10M${x + 21} 156h10`} stroke="#fff" strokeWidth="2" />
      </g>}
      {tipo === 'tv' && [[-24, '+'], [24, '−']].map(([d, s]) => <g key={s}><circle cx={x + d} cy={158} r="13" fill={boton === 'volumen' ? NARANJA : '#374151'} /><T x={x + d} y={164} t={18} c="#fff" b>{s}</T></g>)}
      {[-24, 0, 24].map(d => <circle key={d} cx={x + d} cy={190} r="9" fill="#374151" />)}
      {resaltar('casa', x, 152, 13)}{resaltar('atras', x - 26, 152, 13)}{resaltar('menu', x + 26, 152, 13)}{resaltar('izquierda', x - 24, 96, 11)}{resaltar('ok', x, 96, 24)}
    </g>
  )
}

// Una pila AAA parada, con el + arriba o abajo
const Pila = ({ x, y, abajo }) => <g><image href={PILA} x={x - 63} y={y - 16} width="126" height="32" transform={`rotate(${abajo ? 90 : -90} ${x} ${y})`} /></g>

// ── Pantallas de menús ──
// Marca de una opción: 'si' (elegir), un número de orden o 'no' (no tocar)
const Marca = ({ x, y, m }) => (m === 'no' ? <Mal x={x} y={y} r={12} /> : m === 'si' ? <Flecha x={x + 28} y={y} largo={38} giro={180} /> : m ? <Numero x={x} y={y} n={m} /> : null)

const APPS = ['#dc2626', '#2563eb', '#7c3aed', '#0d9488', '#ea580c']
const Rayas = ({ x, y, c = '#fff' }) => <path d={`M${x - 9} ${y - 7}h18M${x - 9} ${y}h18M${x - 9} ${y + 7}h18`} stroke={c} strokeWidth="3.4" strokeLinecap="round" />
const Lupa = ({ x, y }) => <path d={`M${x - 6} ${y - 1}a6 6 0 1 0 12 0a6 6 0 1 0 -12 0M${x + 5} ${y + 4}l5 5`} fill="none" stroke="#cbd5e1" strokeWidth="2.4" strokeLinecap="round" />
// Inicio de 2026: la barra de íconos va arriba, sigue el anuncio y las
// aplicaciones quedan más abajo, en su propia fila
const BarraInicio = ({ x, y }) => <g><Rayas x={x} y={y} c="#cbd5e1" /><Lupa x={x + 32} y={y} /><rect x={x + 50} y={y - 13} width="28" height="26" rx="6" fill="#fff" /><g transform={`translate(${x + 64} ${y}) scale(.8)`}><Casa x={0} y={0} c={TINTA} /></g>{[0, 1, 2].map(i => <rect key={i} x={x + 92 + i * 26} y={y - 7} width="15" height="13" rx="3" fill="none" stroke="#cbd5e1" strokeWidth="2" />)}</g>
// Las dos pantallas de inicio del Fire TV, una al lado de la otra
const FireEntrada = () => (
  <g>
    <T x={130} y={18} t={16} b>Si ves la tuerca</T><rect y="28" width="260" height="222" rx="10" fill="#111418" /><path d="M0 38a10 10 0 0 1 10 -10H250a10 10 0 0 1 10 10V108H0z" fill="#1e3a5f" />
    <Casa x={24} y={136} c="#cbd5e1" />{APPS.map((c, i) => <rect key={c} x={46 + i * 33} y="124" width="28" height="22" rx="3" fill={c} />)}<Tuerca x={234} y={135} r={13} />
    <rect x="212" y="113" width="44" height="44" rx="8" fill="none" stroke={NARANJA} strokeWidth="5" /><Flecha x={234} y={222} largo={60} giro={-90} /><T x={118} y={206} t={16} c="#fff" b>Oprime la tuerca</T>
    <T x={410} y={18} t={16} b>Si no la ves</T><rect x="280" y="28" width="260" height="222" rx="10" fill="#0f1214" />
    {[0, 1].map(f => APPS.slice(0, 3).map((c, i) => <rect key={`${f}${c}`} x={438 + i * 34} y={176 + f * 34} width="30" height="26" rx="6" fill={c} opacity=".35" />))}
    <rect x="286" y="34" width="144" height="210" rx="14" fill="#2b2d30" /><circle cx="304" cy="52" r="8" fill="#60a5fa" /><rect x="318" y="48" width="42" height="8" rx="4" fill="#94a3b8" />
    {[['Juegos', 84], ['Arte y fotos', 109], ['Appstore', 134]].map(([t, y]) => <g key={t}><rect x="297" y={y - 11} width="13" height="12" rx="3" fill="none" stroke="#cbd5e1" strokeWidth="2" /><T x={318} y={y} t={14} c="#e2e8f0" a="start">{t}</T></g>)}
    <path d="M298 150H418" stroke="#52565c" strokeWidth="2" />{[164, 184].map(y => <g key={y}><rect x="297" y={y - 6} width="13" height="12" rx="3" fill="none" stroke="#94a3b8" strokeWidth="2" /><rect x="318" y={y - 4} width="66" height="8" rx="4" fill="#64748b" /></g>)}
    <rect x="291" y="201" width="134" height="36" rx="10" fill="#fff" stroke={NARANJA} strokeWidth="4" /><Tuerca x={307} y={219} r={9} c={TINTA} /><T x={371} y={224} t={14} b>Configuración</T>
    <circle cx="484" cy="78" r="25" fill="#374151" stroke={NARANJA} strokeWidth="5" /><Rayas x={484} y={78} /><T x={484} y={126} t={15} c="#fff" b>1. Oprime ☰</T><T x={484} y={148} t={15} c="#fff" b>2. Baja</T>
  </g>
)
const FireListo = () => <g><rect width={W} height={H} rx="10" fill="#0f1214" /><path d="M0 10a10 10 0 0 1 10 -10H530a10 10 0 0 1 10 10V122H0z" fill="#1e3a5f" /><BarraInicio x={34} y={26} /><rect x="30" y="60" width="170" height="15" rx="5" fill="#fff" opacity=".85" /><rect x="30" y="86" width="110" height="11" rx="5" fill="#fff" opacity=".45" />{[0, 1, 2, 3].map(i => <rect key={i} x={24 + i * 126} y="132" width="116" height="48" rx="9" fill="#334155" />)}{APPS.map((c, i) => <rect key={c} x={24 + i * 100} y="190" width="90" height="44" rx="10" fill={c} />)}<Bien x={490} y={46} r={24} /></g>
const FireFila = () => (
  <g>
    <rect width={W} height={H} rx="10" fill="#0f1214" /><path d="M0 10a10 10 0 0 1 10 -10H530a10 10 0 0 1 10 10V66H0z" fill="#1e3a5f" /><BarraInicio x={34} y={24} /><rect x="300" y="18" width="120" height="12" rx="5" fill="#fff" opacity=".6" />
    {[0, 1, 2, 3].map(i => <rect key={i} x={86 + i * 114} y="76" width="104" height="36" rx="8" fill="#334155" opacity=".7" />)}
    <Flecha x={44} y={56} largo={92} giro={90} />
    {['YouTube', 'Netflix', 'Prime', 'Otra', '¿TV?'].map((t, i) => <g key={t}><rect x={14 + i * 104} y="154" width="96" height="46" rx="10" fill={i === 4 ? '#fff' : '#334155'} stroke={i === 4 ? NARANJA : 'none'} strokeWidth="5" /><T x={62 + i * 104} y={183} t={i === 4 ? 19 : 15} c={i === 4 ? TINTA : '#fff'} b={i === 4}>{t}</T></g>)}
    <T x={74} y={138} t={16} c="#fff" b a="start">1. Baja hasta tus aplicaciones</T>
    <Flecha x={26} y={224} largo={120} /><T x={162} y={230} t={16} c="#fff" b a="start">2. Ve a la derecha, hasta el final</T>
  </g>
)
// Las preguntas que salen antes de borrar, permitir o instalar
const FireConfirmar = ({ pregunta, detalle = 'Esto libera espacio. ¿Quieres continuar?', no = 'Cancelar', si = 'Confirmar' }) => (
  <g>
    <rect width={W} height={H} rx="10" fill="#1c1e21" /><path d={ICONOS.apps} transform="translate(80 118) scale(2.2)" fill="none" stroke="#fff" strokeWidth="2" opacity=".14" /><rect x="200" y="40" width="200" height="16" rx="4" fill="#fff" opacity=".05" /><rect x="200" y="190" width="160" height="14" rx="4" fill="#fff" opacity=".05" />
    <T x={270} y={78} t={23} c="#fff">{pregunta}</T><T x={270} y={110} t={15} c="#cbd5e1">{detalle}</T>
    <rect x="104" y="138" width="162" height="42" rx="3" fill="#5b5e63" /><T x={185} y={165} t={17} c="#fff">{no}</T>
    <rect x="274" y="138" width="162" height="42" rx="3" fill="#fff" stroke={NARANJA} strokeWidth="5" /><T x={355} y={165} t={18} b>{si}</T><Flecha x={355} y={236} largo={46} giro={-90} />
  </g>
)
// El primer renglón de «Acerca de», que se oprime 7 veces
const FireSiete = () => (
  <g>
    <rect width={W} height={H} rx="10" fill="#26282b" /><rect x="168" width="232" height={H} fill="#191a1d" /><path d={ICONOS.equipo} transform="translate(84 104) scale(2)" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" /><T x={84} y={162} t={15} c="#fff">Mi Fire TV</T><T x={186} y={32} t={13} c="#cbd5e1" a="start">ACERCA DE</T>
    <rect x="168" y="46" width="232" height="50" fill="#fff" /><T x={186} y={67} t={16} b a="start">Fire TV Stick</T><T x={186} y={86} t={12} c="#475569" a="start">El nombre de tu equipo</T>
    {['Almacenamiento', 'Buscar actualizaciones', 'Red'].map((t, i) => <T key={t} x={186} y={126 + i * 42} t={15.5} c="#e2e8f0" a="start">{t}</T>)}
    <circle cx="470" cy="70" r="34" fill="#111827" stroke={NARANJA} strokeWidth="5" /><circle cx="470" cy="70" r="14" fill={NARANJA} /><T x={470} y={138} t={34} c="#fff" b>7</T><T x={470} y={160} t={16} c="#fff" b>veces</T>
    <rect x="410" y="186" width="122" height="46" rx="8" fill="#fff" /><T x={471} y={206} t={13} b>Ya eres</T><T x={471} y={223} t={13} b>desarrollador</T>
  </g>
)
// Downloader en la tienda. `boton`: ya está abierta y falta descargarla
const Tienda = ({ boton }) => (
  <g>
    <rect width={W} height={H} rx="10" fill="#0f1214" /><rect x="24" y="16" width="492" height="38" rx="10" fill="#2b2d30" /><Lupa x={48} y={34} /><T x={72} y={41} t={17} c="#fff" b a="start">Downloader</T>
    <rect x="40" y="76" width="150" height="104" rx="12" fill={NARANJA} stroke="#fff" strokeWidth={boton ? 0 : 5} /><T x={115} y={134} t={20} c="#fff" b>Downloader</T><T x={115} y={206} t={15} c="#e2e8f0">de AFTVnews</T>
    {boton ? <g><T x={226} y={100} t={21} c="#fff" b a="start">Downloader</T><T x={226} y={124} t={15} c="#cbd5e1" a="start">Gratis</T><rect x="224" y="140" width="190" height="42" rx="8" fill="#fff" stroke={NARANJA} strokeWidth="5" /><T x={319} y={167} t={18} b>Descargar</T><Flecha x={478} y={161} largo={52} giro={180} /></g>
      : <g>{[222, 382].map(x => <g key={x}><rect x={x} y="76" width="134" height="104" rx="12" fill="#334155" /><T x={x + 67} y={134} t={15} c="#94a3b8">Otra</T></g>)}<Flecha x={115} y={244} largo={30} giro={-90} /><T x={222} y={222} t={16} c="#fff" b a="start">La naranja y gratis</T><Bien x={398} y={217} r={12} /></g>}
  </g>
)
// Dentro de Downloader: la barra del código, o sus archivos descargados
const Downloader = ({ archivos }) => (
  <g>
    <rect width={W} height={H} rx="10" fill="#2f3237" />
    {archivos ? (
      <g>
        <rect width="150" height={H} rx="10" fill={NARANJA} />{['Inicio', 'Archivos', 'Favoritos', 'Ajustes'].map((t, i) => <g key={t}>{i === 1 && <rect y={64} width="150" height="42" fill="#fff" />}<T x={22} y={49 + i * 42} t={16} c={i === 1 ? TINTA : '#fff'} b={i === 1} a="start">{t}</T></g>)}<Numero x={134} y={85} n={1} />
        {['archivo-viejo-1', 'archivo-viejo-2'].map((t, i) => <g key={t}><rect x="172" y={24 + i * 48} width="344" height="38" rx="6" fill="#4b5057" /><T x={190} y={48 + i * 48} t={15} c="#e2e8f0" a="start">{t}</T></g>)}
        <rect x="200" y="152" width="250" height="46" rx="8" fill="#fff" stroke={NARANJA} strokeWidth="5" /><T x={318} y={181} t={18} b>Eliminar todos</T><Numero x={480} y={175} n={2} />
      </g>
    ) : (
      <g>
        <Rayas x={34} y={44} /><rect x="60" y="20" width="318" height="48" rx="8" fill="#fff" stroke={NARANJA} strokeWidth="5" /><T x={78} y={51} t={19} b a="start">El código que te enviamos</T>
        <rect x="390" y="20" width="50" height="48" rx="8" fill="#4b5057" /><T x={415} y={52} t={22} c="#fff" b>#</T><rect x="450" y="20" width="70" height="48" rx="8" fill={OSCURO} /><T x={485} y={51} t={19} c="#fff" b>Ir</T>
        <Flecha x={220} y={132} largo={50} giro={-90} /><T x={220} y={158} t={17} c="#fff" b>1. Escribe el código</T><Flecha x={485} y={132} largo={50} giro={-90} /><T x={474} y={158} t={17} c="#fff" b>2. Oprime Ir</T>
        <rect x="60" y="190" width="420" height="14" rx="7" fill="#4b5057" /><rect x="60" y="190" width="260" height="14" rx="7" fill={NARANJA} /><T x={270} y={232} t={16} c="#e2e8f0">3. Espera a que descargue</T>
      </g>
    )}
  </g>
)
// Mismo orden de la pantalla real
const CUADROS = [['Red', 'red'], ['Mi Fire TV', 'equipo'], ['Cuenta y perfil', 'persona'], ['Apps', 'apps'], ['Pantalla y sonido', 'pantalla'], ['Controles y Bluetooth', 'control'], ['Preferencias', 'preferencias'], ['Control del equipo', 'equipo'], ['TV en vivo', 'pantalla'], ['Notificaciones', 'aviso'], ['Alexa', 'alexa'], ['Accesibilidad', 'persona'], ['Ayuda', 'ayuda']]
const ICONOS = {
  red: 'M-13 -3a19 19 0 0 1 26 0M-8 3a11 11 0 0 1 16 0M0 9v.1', equipo: 'M-14 -4h28v9h-28zM8 1h.1', persona: 'M-5 -6a5 5 0 1 0 10 0a5 5 0 1 0 -10 0M-10 11a10 9 0 0 1 20 0', apps: 'M-11 -11h9v9h-9zM2 -11h9v9h-9zM-11 2h9v9h-9zM6.5 2v9M2 6.5h9',
  pantalla: 'M-13 -9h26v17h-26zM-5 12h10', control: 'M-5 -13h10v26h-10zM0 -7h.1M0 1h.1M0 6h.1', preferencias: 'M-12 -8h24M-12 0h24M-12 8h24M-5 -11v6M5 -3v6M-2 5v6', aviso: 'M-9 7h18l-3 -5v-5a6 6 0 0 0 -12 0v5zM-2 11h4', alexa: 'M-10 0a10 10 0 1 0 20 0a10 10 0 1 0 -20 0', ayuda: 'M-4 -5a4 4 0 1 1 5 5l-1 3M0 9v.1',
}
const partir = (t) => {
  if (t.length < 14) return [t]
  const p = t.split(' '); const m = Math.ceil(p.length / 2)
  return [p.slice(0, m).join(' '), p.slice(m).join(' ')].filter(Boolean)
}
function FireCuadros({ opcion }) {
  return (
    <g>
      <rect width={W} height={H} rx="10" fill="#0b0d10" />
      <T x={14} y={19} t={14} c="#fff" b a="start">Configuración</T>
      {CUADROS.map(([c, icono], i) => {
        const x = 12 + (i % 5) * 104; const y = 28 + Math.floor(i / 5) * 73; const si = c === opcion; const l = partir(c)
        return (
          <g key={c} opacity={si ? 1 : 0.75}>
            <rect x={x} y={y} width="98" height="67" rx="10" fill={si ? '#fff' : '#3a3c40'} stroke={si ? NARANJA : 'none'} strokeWidth="6" />
            <path d={ICONOS[icono]} transform={`translate(${x + 49} ${y + 20})`} fill="none" stroke={si ? TINTA : '#fff'} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            {l.map((s, j) => <T key={s} x={x + 49} y={y + (l.length > 1 ? 47 : 53) + j * 14} t={si ? (l.length > 1 || c.length > 10 ? 14 : 17) : 12} c={si ? TINTA : '#fff'} b={si}>{s}</T>)}
          </g>
        )
      })}
    </g>
  )
}
const ICONO_LISTA = { 'Mi Fire TV': 'equipo', Red: 'red', Preferencias: 'preferencias', 'Zona horaria': 'preferencias', 'Apps desconocidas': 'apps', Audio: 'pantalla' }
function FireLista({ titulo, opciones, marcas = {} }) {
  const alto = Math.min(44, 192 / opciones.length)
  return (
    <g>
      <rect width={W} height={H} rx="10" fill="#26282b" /><rect x="168" width="290" height={H} fill="#191a1d" /><rect x="458" width="82" height={H} rx="10" fill="#202225" />
      <path d={ICONOS[ICONO_LISTA[titulo] || 'apps']} transform="translate(84 104) scale(2)" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      {partir(titulo).map((s, i) => <T key={s} x={84} y={162 + i * 19} t={15} c="#fff">{s}</T>)}
      <T x={186} y={32} t={13} c="#cbd5e1" a="start">{titulo.toUpperCase()}</T>
      {opciones.map((o, i) => {
        const y = 46 + i * alto; const m = marcas[o]; const si = m && m !== 'no'
        return (
          <g key={o}>
            {si && <rect x="168" y={y} width="290" height={alto - 3} fill="#fff" />}
            {titulo === 'Apps instaladas' && !/^Borrar/.test(o)
              ? <g><rect x="184" y={y + alto / 2 - 15} width="28" height="28" rx="4" fill={APPS[i % APPS.length]} /><T x={222} y={y + alto / 2} t={15.5} c={si ? '#111418' : '#e2e8f0'} b={!!si} a="start">{o}</T><T x={222} y={y + alto / 2 + 14} t={11.5} c={si ? '#475569' : '#94a3b8'} a="start">{[0, 48, 112, 65][i] || 30} MB</T></g>
              : <T x={186} y={y + alto / 2 + 4} t={15.5} c={si ? '#111418' : m === 'no' ? '#fca5a5' : '#e2e8f0'} b={!!si} a="start">{o}</T>}
            <Marca x={m === 'si' ? 470 : 482} y={y + alto / 2 - 1} m={m} />
          </g>
        )
      })}
    </g>
  )
}
const FondoAndroid = ({ claro }) => (
  <g opacity={claro ? 1 : 0.28}>
    {['Inicio', 'Tienda', 'Aplicaciones'].map((t, i) => <T key={t} x={34 + i * 62} y={34} t={13} c="#e2e8f0" a="start">{t}</T>)}
    {[0, 1, 2].map(f => [0, 1, 2, 3, 4].map(k => <rect key={`${f}${k}`} x={34 + k * 97} y={76 + f * 58} width="88" height="46" rx="5" fill={['#dc2626', '#2563eb', '#0d9488', '#7c3aed', '#ea580c'][(f * 2 + k) % 5]} opacity=".75" />))}
  </g>
)
const BoxInicio = () => (
  <g>
    <rect width={W} height={H} rx="10" fill="#1a1625" /><FondoAndroid claro />
    <circle cx={470} cy={29} r="20" fill="#fff" /><Tuerca x={470} y={29} c={TINTA} /><circle cx={470} cy={29} r="24" fill="none" stroke={NARANJA} strokeWidth="5" />
    <rect x="396" y="96" width="130" height="34" rx="8" fill="#fff" /><T x={461} y={119} t={17} b>Ajustes</T><Flecha x={470} y={94} largo={36} giro={-90} />
  </g>
)
function BoxLista({ titulo, opciones, marcas = {} }) {
  const alto = Math.min(44, 188 / opciones.length)
  return (
    <g>
      <rect width={W} height={H} rx="10" fill="#0d0b14" /><FondoAndroid />
      <rect x="218" width={W - 218} height={H} rx="10" fill="#202226" /><T x={240} y={34} t={18} c="#fff" b a="start">{titulo}</T>
      {opciones.map((o, i) => {
        const y = 52 + i * alto; const m = marcas[o]; const si = m && m !== 'no'
        return (
          <g key={o}>
            {si && <rect x="224" y={y} width={W - 236} height={alto - 4} rx="6" fill="#4b5563" stroke={NARANJA} strokeWidth="3" />}
            <T x={240} y={y + alto / 2 + 4} t={15.5} c={m === 'no' ? '#fca5a5' : '#fff'} b={!!si} a="start">{o}</T>
            {m === 'si' ? <Flecha x={172} y={y + alto / 2 - 1} largo={46} /> : <Marca x={510} y={y + alto / 2 - 1} m={m} />}
          </g>
        )
      })}
    </g>
  )
}
function Ajustes({ titulo, opciones, marcas = {} }) {
  return (
    <Celular x={140} w={260}>
      <T x={270} y={48} t={18} b>{titulo}</T>
      {opciones.map((o, i) => {
        const y = 64 + i * 42; const m = marcas[o]
        return <g key={o}><rect x="156" y={y} width="228" height="36" rx="8" fill={m ? '#ffedd5' : '#f1f5f9'} stroke={m ? NARANJA : 'none'} strokeWidth="3" /><T x={270} y={y + 24} t={15.5} b={!!m}>{o}</T>{m === 'si' ? <Flecha x={96} y={y + 18} largo={54} /> : <Marca x={420} y={y + 18} m={m} />}</g>
      })}
    </Celular>
  )
}

// ── Aparatos y acciones ──
// `sigue`: el paso termina en la espera; conectar va en el paso siguiente
const Desenchufar = ({ equipo, tiempo, sigue }) => (
  <g transform={sigue ? 'translate(90 0)' : undefined}>
    <T x={92} y={26} b t={17} c={OSCURO}>1. Desconecta</T><Enchufe x={44} y={86} /><Clavija x={104} y={86} /><path d="M142 86c24 0 24 74 -10 74h-30" fill="none" stroke={TINTA} strokeWidth="6" />
    <Equipo x={80} y={equipo === 'router' ? 192 : 184} tipo={equipo} />
    <Flecha x={172} y={120} largo={42} /><T x={270} y={26} b t={17} c={OSCURO}>2. Espera</T><Reloj x={270} y={112} r={44} texto={tiempo} />
    {!sigue && <><Flecha x={328} y={120} largo={42} />
    <T x={456} y={26} b t={17} c={VERDE}>3. Conecta</T><Enchufe x={416} y={86} /><Clavija x={424} y={86} /><path d="M462 86c34 0 34 74 -4 74h-20" fill="none" stroke={TINTA} strokeWidth="6" /><Bien x={464} y={54} />
    <Equipo x={456} y={equipo === 'router' ? 192 : 184} tipo={equipo} /></>}
  </g>
)
const RelojGrande = ({ titulo, tiempo }) => <g><T x={270} y={36} t={21} b>{titulo}</T><Reloj x={270} y={126} r={62} /><T x={270} y={226} t={24} b c={OSCURO}>{tiempo}</T></g>
const Video = () => <Tv fondo="#1f2937"><rect x="122" y="26" width="86" height="24" rx="5" fill="#fff" /><Play x={136} y={38} r={8} /><T x={176} y={43} t={13} b>YouTube</T><Play x={270} y={110} r={32} /><rect x="126" y="176" width="288" height="7" rx="3" fill="#64748b" /><rect x="126" y="176" width="120" height="7" rx="3" fill={ROJO} /></Tv>
const Canal = () => (
  <Tv fondo="#0b3b2e">
    <rect x="110" y="14" width="96" height="186" fill="#0f172a" />{['Canal 1', 'Canal 2', 'Canal 3', 'Canal 4'].map((c, i) => <g key={c}><rect x="116" y={24 + i * 42} width="84" height="34" rx="5" fill={i === 1 ? OSCURO : '#334155'} /><T x={158} y={46 + i * 42} t={14} c="#fff" b={i === 1}>{c}</T></g>)}
    <circle cx="318" cy="106" r="38" fill="none" stroke="#fff" strokeWidth="3" opacity=".6" /><path d="M318 14V200" stroke="#fff" strokeWidth="3" opacity=".6" /><Bien x={398} y={44} r={20} />
  </Tv>
)
const Foto = () => (
  <g>
    <Tv x={40} w={260} h={160} y={22}><rect x="86" y="62" width="168" height="78" rx="8" fill="#fff" /><T x={170} y={96} t={20} b c={ROJO}>Error</T><T x={170} y={120} t={14}>Aviso en pantalla</T></Tv>
    <Celular x={376} w={112} y={18} h={214}><rect x="388" y="52" width="88" height="66" fill="#0f172a" /><rect x="402" y="66" width="60" height="38" rx="4" fill="#fff" /><T x={432} y={91} t={15} b c={ROJO}>Error</T><circle cx="432" cy="186" r="19" fill="#fff" stroke={NARANJA} strokeWidth="6" /></Celular>
    <Flecha x={316} y={110} largo={50} />
  </g>
)
const FotoControl = () => (
  <g><Mando x={90} tipo="box" /><Equipo x={236} y={130} tipo="box" /><Flecha x={310} y={128} largo={54} /><Celular x={388} w={112} y={18} h={214}><circle cx="444" cy="186" r="19" fill="#fff" stroke={NARANJA} strokeWidth="6" /><g transform="translate(409 46) scale(.42)"><Mando x={46} tipo="box" /></g><rect x="454" y="86" width="34" height="14" rx="4" fill={TINTA} /></Celular></g>
)
const Cerrar = () => (
  <g>
    <Tv x={24} w={204} h={136} y={36}><rect x="52" y="60" width="148" height="86" rx="7" fill={OSCURO} /><T x={126} y={110} t={17} c="#fff" b>Aplicación</T><Mal x={200} y={60} r={20} c="#64748b" /></Tv><T x={126} y={228} b t={17}>1. Ciérrala</T>
    <Flecha x={246} y={106} largo={48} /><Tv x={312} w={204} h={136} y={36}><rect x="340" y="60" width="148" height="86" rx="7" fill={OSCURO} /><Play x={414} y={103} r={22} c={TINTA} /></Tv><T x={414} y={228} b t={17}>2. Ábrela otra vez</T>
  </g>
)
const Chat = ({ texto, nuestro }) => <g><rect x="40" y="14" width="460" height="222" rx="14" fill="#efeae2" />{nuestro ? <><rect x="60" y="50" width="350" height="116" rx="12" fill="#fff" /><T x={78} y={82} t={19} b a="start">🔑 {texto}</T><rect x="78" y="100" width="210" height="13" rx="5" fill="#cbd5e1" /><rect x="78" y="126" width="160" height="13" rx="5" fill="#cbd5e1" /></> : <><rect x="60" y="34" width="230" height="46" rx="12" fill="#fff" /><T x={78} y={63} t={16} a="start">¿Cómo te fue?</T><rect x="150" y="104" width="330" height="62" rx="12" fill="#d9fdd3" /><T x={168} y={141} t={18} b a="start">{texto}</T></>}<rect x="60" y="188" width="360" height="34" rx="17" fill="#fff" /><circle cx="456" cy="205" r="18" fill={VERDE} /><path d="M449 197l16 8l-16 8z" fill="#fff" /></g>
const Datos = ({ no }) => <Tv><T x={270} y={48} t={18} c="#fff" b>Iniciar sesión</T>{[['Usuario', '7 3 1 0 …'], ['Contraseña', '• • • • • •']].map(([l, v], i) => <g key={l}><T x={150} y={78 + i * 52} t={13} c="#cbd5e1" a="start">{l}</T><rect x="150" y={84 + i * 52} width="240" height="27" rx="5" fill="#fff" /><T x={162} y={103 + i * 52} t={16} a="start">{v}</T></g>)}<rect x="210" y="170" width="120" height="24" rx="5" fill={no ? '#64748b' : NARANJA} /><T x={270} y={187} t={14} c="#fff" b>Entrar</T>{no ? <Mal x={400} y={36} r={26} /> : <Bien x={400} y={36} r={18} />}</Tv>
const Confusos = () => <g>{[['0', 'número cero', 'O', 'letra o'], ['l', 'ele minúscula', 'I', 'i mayúscula'], ['5', 'número cinco', 'S', 'letra ese']].map(([a, la, b, lb], i) => <g key={a} transform={`translate(${i * 178 + 8} 0)`}><rect x="4" y="20" width="160" height="206" rx="12" fill="#fff" stroke="#e2e8f0" strokeWidth="2" /><text x="46" y="118" fontSize="64" fontFamily="Courier New, monospace" fontWeight="700" textAnchor="middle" fill={TINTA}>{a}</text><T x={84} y={108} t={30} c={ROJO} b>≠</T><text x="124" y="118" fontSize="64" fontFamily="Courier New, monospace" fontWeight="700" textAnchor="middle" fill={NARANJA}>{b}</text><T x={84} y={164} t={16}>{la}</T><T x={84} y={196} t={16} c="#c2410c" b>{lb}</T></g>)}</g>
const Compartir = () => <g><Celular x={36} w={120} y={14} h={222}><T x={96} y={62} t={15} b>Zona wifi</T><rect x="70" y="80" width="52" height="28" rx="14" fill={VERDE} /><circle cx="108" cy="94" r="11" fill="#fff" /><T x={96} y={140} t={13}>Activada</T></Celular><Ondas x={170} y={118} /><Tv x={256} w={250} h={150} y={34}><T x={381} y={66} t={16} c="#fff" b>Wifi</T><rect x="276" y="82" width="210" height="34" rx="6" fill={OSCURO} /><T x={381} y={105} t={16} c="#fff" b>Mi celular</T><rect x="276" y="124" width="210" height="30" rx="6" fill="#334155" /><T x={381} y={145} t={14} c="#cbd5e1">Wifi de la casa</T></Tv></g>
const Pilas = () => (
  <g>
    <rect x="60" y="16" width="150" height="218" rx="30" fill="#111827" /><rect x="84" y="52" width="102" height="146" rx="8" fill="#374151" />
    {[[98, '+', '−'], [140, '−', '+']].map(([x, a, b]) => <g key={x}><Pila x={x + 17} y={125} abajo={a !== '+'} />{[[a, 74], [b, 176]].map(([s, y]) => <g key={y}><circle cx={x + 17} cy={y} r="12" fill={s === '+' ? OSCURO : TINTA} stroke="#fff" strokeWidth="2" /><T x={x + 17} y={y + 7} t={21} c="#fff" b>{s}</T></g>)}</g>)}
    <Flecha x={300} y={124} largo={76} giro={180} /><T x={412} y={94} t={21} b>Pilas nuevas</T><T x={412} y={126} t={17}>El + con el +</T><T x={412} y={150} t={17}>y el – con el –</T><Bien x={412} y={188} r={20} />
  </g>
)
const Control = ({ tipo, boton, nota }) => <g><Mando x={150} tipo={tipo} boton={boton} /><Flecha x={272} y={boton === 'casa' ? alturaCasa(tipo) : 96} largo={74} giro={180} />{boton === 'casa' ? <g transform={`translate(0 ${Math.max(-88, alturaCasa(tipo) - 152)})`}><rect x="296" y="92" width="224" height="118" rx="14" fill="#fff" stroke={NARANJA} strokeWidth="4" /><g transform="translate(408 128) scale(1.9)"><Casa x={0} y={0} c={TINTA} /></g><T x={408} y={186} t={18} b>{nota}</T></g> : <g><rect x="296" y="62" width="224" height="68" rx="14" fill="#fff" stroke={NARANJA} strokeWidth="4" /><T x={408} y={103} t={20} b>{nota}</T></g>}</g>
// Varios botones a la vez: a la izquierda dónde están, a la derecha cuáles son
const BOTONES = { izquierda: 'Flecha izquierda', atras: 'Atrás', casa: 'Casita', menu: 'Tres rayitas' }
const Boton = ({ b, x, y }) => (
  <g><circle cx={x} cy={y} r="19" fill={OSCURO} />
    {b === 'casa' ? <Casa x={x} y={y} /> : <path d={{ izquierda: `M${x + 5} ${y - 9}l-10 9l10 9`, atras: `M${x + 9} ${y + 8}v-3q0 -6 -6 -6h-11m5 -6l-6 6l6 6`, menu: `M${x - 9} ${y - 7}h18m-18 7h18m-18 7h18` }[b]} fill="none" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />}
  </g>
)
const Combo = ({ tipo, botones, tiempo, veces }) => {
  const alto = 46
  const y0 = 140 - ((botones.length - 1) * alto) / 2
  return (
    <g>
      <Mando x={84} tipo={tipo} botones={botones} />
      {veces ? (
        <g>
          <T x={176} y={34} t={17} b c={OSCURO} a="start">1. Sostén la casita y oprime 3 veces</T><Boton b="casa" x={200} y={72} /><T x={240} y={80} t={24} b>+</T><Boton b="menu" x={280} y={72} /><T x={312} y={80} t={24} b a="start">× 3</T>
          <path d="M176 118H520" stroke="#e2e8f0" strokeWidth="3" /><T x={176} y={152} t={17} b c={OSCURO} a="start">2. Suelta la casita y oprime 9 veces</T><Boton b="menu" x={200} y={194} /><T x={232} y={202} t={24} b a="start">× 9</T>
        </g>
      ) : (
        <g>
          <rect x="160" y="16" width="230" height="218" rx="14" fill="#fff" stroke={NARANJA} strokeWidth="4" /><T x={275} y={46} t={17} b>Al mismo tiempo</T>
          {botones.map((b, i) => <g key={b}><Boton b={b} x={192} y={y0 + i * alto} /><T x={222} y={y0 + 6 + i * alto} t={17} b a="start">{BOTONES[b]}</T></g>)}
          <Reloj x={464} y={100} r={42} /><T x={464} y={176} t={18} b c={OSCURO}>{tiempo}</T><T x={464} y={200} t={15}>sin soltar</T>
        </g>
      )}
    </g>
  )
}
const SacarPilas = () => (
  <g>
    <T x={92} y={34} t={17} b c={OSCURO}>1. Espera</T><Reloj x={92} y={116} r={44} texto="5 segundos" /><Flecha x={164} y={120} largo={48} />
    <T x={378} y={26} t={17} b c={OSCURO}>2. Saca las pilas</T><rect x="244" y="42" width="106" height="192" rx="28" fill="#111827" /><rect x="262" y="76" width="70" height="122" rx="8" fill="#374151" /><Flecha x={362} y={138} largo={44} />
    {[424, 470].map((x, i) => <g key={x}><Pila x={x + 17} y={141} abajo={i === 1} /></g>)}
  </g>
)
const Sincronizado = ({ tipo = 'fire' }) => (
  <g>
    <Mando x={80} tipo={tipo} boton="casa" />{tipo === 'box' && <circle cx="80" cy="33" r="17" fill="none" stroke="#38bdf8" strokeWidth="5" />}
    <Ondas x={140} y={tipo === 'basico' ? 36 : 56} c="#0284c7" /><g transform={`translate(0 ${alturaCasa(tipo) - 158})`}><T x={196} y={150} t={15} b a="start">Oprime</T><T x={196} y={170} t={15} b a="start">la casita</T><Flecha x={188} y={158} largo={58} giro={180} /></g>
    <Tv x={290} w={226} h={140} y={26}><Bien x={403} y={78} r={24} /><T x={403} y={128} t={16} c="#fff" b>Control conectado</T></Tv><T x={403} y={226} t={16} b>Luz azul: quedó listo</T>
  </g>
)
const Camara = () => (
  <g>
    <g transform="translate(4 124) rotate(-90 60 0) scale(.72)"><Mando x={60} tipo="box" /></g>
    <Flecha x={240} y={136} largo={56} /><Celular x={330} w={128} y={5} h={240}><rect x="336" y="30" width="116" height="150" fill="#0f172a" /><rect x="372" y="86" width="44" height="94" rx="10" fill="#374151" /><circle cx="394" cy="84" r="24" fill="#c084fc" opacity=".4" /><circle cx="394" cy="84" r="11" fill="#f3e8ff" /><circle cx="394" cy="206" r="15" fill="#fff" stroke={NARANJA} strokeWidth="5" /></Celular>
    <T x={110} y={204} t={16} b>Oprime un botón</T><T x={500} y={74} t={15} b>¿Se ve</T><T x={500} y={94} t={15} b>la luz?</T>
  </g>
)
const Usb = ({ x, y }) => <g><rect x={x - 26} y={y - 11} width="52" height="22" rx="3" fill="#fff" /><rect x={x - 20} y={y - 6} width="40" height="7" fill="#475569" /><T x={x} y={y + 28} t={13} c="#fff">USB</T></g>
const Pared = ({ equipo = 'fire', multitoma }) => (
  <g>
    <rect x="14" y="10" width="246" height="230" rx="14" fill="#ecfdf5" stroke={VERDE} strokeWidth="3" /><T x={137} y={40} b t={18} c={VERDE}>Así sí</T><Enchufe x={70} y={104} /><Clavija x={78} y={104} /><path d="M116 104c60 0 80 20 70 62" fill="none" stroke={TINTA} strokeWidth="6" /><Equipo x={176} y={184} tipo={equipo} /><T x={78} y={168} t={14}>Enchufe</T><T x={78} y={186} t={14}>de la pared</T><Bien x={232} y={36} r={16} />
    <rect x="280" y="10" width="246" height="230" rx="14" fill="#fef2f2" stroke={ROJO} strokeWidth="3" /><T x={403} y={40} b t={18} c={ROJO}>Así no</T>
    {multitoma ? <g><rect x="306" y="88" width="196" height="48" rx="10" fill="#fff" stroke={GRIS} strokeWidth="3" />{[336, 382, 428, 474].map(x => <g key={x}><rect x={x - 8} y="102" width="4" height="16" fill={TINTA} /><rect x={x + 4} y="102" width="4" height="16" fill={TINTA} /></g>)}<T x={403} y={176} t={16}>Multitoma llena</T></g>
      : <g><rect x="310" y="68" width="186" height="112" rx="8" fill="#334155" /><Usb x={360} y={110} /><path d="M386 110h40v40" fill="none" stroke="#fff" strokeWidth="5" /><T x={403} y={210} t={16}>USB del televisor</T></g>}
    <Mal x={498} y={36} r={16} />
  </g>
)
const Fuente = () => <g><Mando x={80} tipo="tv" boton="fuente" /><Flecha x={136} y={40} largo={58} /><Tv x={216} w={300} h={176} y={20}><T x={366} y={48} t={17} c="#fff" b>Entrada / Source</T>{['TV', 'HDMI 1', 'HDMI 2', 'HDMI 3'].map((o, i) => <g key={o}><rect x="250" y={60 + i * 33} width="232" height="28" rx="5" fill={i === 2 ? OSCURO : '#334155'} /><T x={366} y={80 + i * 33} t={16} c="#fff" b={i === 2}>{o}</T></g>)}</Tv></g>
const Puertos = ({ equipo, extension }) => (
  <g>
    <image href={PUERTOS_HDMI} x="20" y="14" width="182" height="222" /><rect x="58" y="146" width="104" height="58" rx="10" fill="none" stroke={NARANJA} strokeWidth="6" />
    <T x={380} y={34} t={17} b>Atrás del televisor</T><T x={380} y={56} t={15}>busca donde dice HDMI</T>
    <Flecha x={284} y={174} largo={78} giro={180} />
    {extension ? <image href={CABLE_HDMI} x="282" y="74" width="196" height="131" /> : <Equipo x={366} y={174} tipo={equipo} />}
    <T x={380} y={226} t={16} b>{extension ? 'Con el cable corto le entra más aire' : 'Cámbialo de entrada'}</T>
  </g>
)
const Logo = ({ tiempo }) => <g><Tv x={30} w={290} h={176} y={20}><T x={175} y={116} t={34} c="#fff" b>Logo</T><circle cx="175" cy="156" r="13" fill="none" stroke={NARANJA} strokeWidth="5" strokeDasharray="56 30" /></Tv><Reloj x={436} y={94} r={48} texto={tiempo} /><T x={436} y={202} t={15}>sin desconectarlo</T></g>
const Cable = () => <g><Clavija x={70} y={90} /><path d="M108 90c70 0 60 90 130 90h40" fill="none" stroke={TINTA} strokeWidth="8" /><rect x="276" y="166" width="38" height="28" rx="5" fill={TINTA} /><rect x="314" y="173" width="18" height="14" fill={GRIS} /><T x={98} y={138} t={17} b>Otro cargador</T><T x={296} y={224} t={17} b>Otro cable</T><Flecha x={350} y={180} largo={48} /><Equipo x={460} y={180} tipo="fire" /></g>
const Enfriar = ({ equipo, tiempo }) => <g><Equipo x={150} y={170} tipo={equipo} /><Enchufe x={330} y={170} /><Clavija x={412} y={170} /><T x={150} y={226} t={16} b>Déjalo enfriar</T><T x={376} y={232} t={16} b>Desconectado</T><Reloj x={270} y={50} r={30} /><T x={370} y={57} t={20} b c={OSCURO}>{tiempo}</T></g>
const LugarAire = () => <g><rect x="24" y="190" width="230" height="10" rx="3" fill="#a16207" /><Equipo x={138} y={168} tipo="box" /><Bien x={138} y={62} r={20} /><T x={138} y={230} t={16} b>Despejado</T><rect x="290" y="190" width="230" height="10" rx="3" fill="#a16207" /><Equipo x={404} y={168} tipo="box" /><rect x="336" y="122" width="136" height="24" rx="3" fill="#7c3aed" /><rect x="346" y="100" width="116" height="22" rx="3" fill="#0d9488" /><Mal x={404} y={62} r={20} /><T x={404} y={230} t={16} b>Con cosas encima</T></g>
const Luz = () => <g><rect x="70" y="80" width="400" height="104" rx="22" fill={TINTA} /><T x={210} y={142} t={30} c="#fff" b>TV Box</T><circle cx="404" cy="132" r="30" fill="#38bdf8" opacity=".3" /><circle cx="404" cy="132" r="13" fill="#38bdf8" /><circle cx="404" cy="132" r="38" fill="none" stroke={NARANJA} strokeWidth="6" /><Flecha x={404} y={30} largo={58} giro={90} /><T x={270} y={222} t={18} b>¿Prende? ¿De qué color?</T></g>
const Apuntar = () => <g><Tv x={300} w={210} h={116} y={16} /><Equipo x={404} y={196} tipo="box" /><g transform="translate(20 128) rotate(-90 60 60) scale(.62)"><Mando x={60} tipo="box" /></g><path d="M178 190H330" stroke={ROJO} strokeWidth="5" strokeDasharray="12 9" /><T x={250} y={176} t={15} b>Directo</T><Bien x={490} y={196} /></g>
const Mouse = () => <g><rect x="50" y="86" width="230" height="78" rx="16" fill={TINTA} /><T x={136} y={132} t={22} c="#fff" b>TV Box</T><Usb x={236} y={118} /><path d="M264 118c60 0 50 60 110 50" fill="none" stroke={GRIS} strokeWidth="7" /><rect x="372" y="104" width="86" height="118" rx="42" fill="#fff" stroke={TINTA} strokeWidth="5" /><path d="M415 106v42M374 150h82" stroke={TINTA} strokeWidth="4" /><T x={415} y={92} t={16} b>Mouse USB</T></g>
const Cerca = () => <g><Router x={110} y={116} tipo="router" /><Ondas x={178} y={106} /><Tv x={262} w={150} h={100} y={50}><Play x={337} y={100} r={18} c={VERDE} /></Tv><Bien x={446} y={62} r={18} /><T x={270} y={206} t={18} b>Cerca y sin otros aparatos usando el internet</T></g>
const Volumen = () => <g><Mando x={110} tipo="tv" boton="volumen" /><Flecha x={232} y={158} largo={58} giro={180} /><T x={290} y={152} t={17} b>Súbele</T><Tv x={350} w={160} h={104} y={30}><path d="M396 72h12l16 -14v48l-16 -14h-12z" fill="#fff" /><path d="M434 68q10 14 0 28M444 60q18 22 0 44" fill="none" stroke="#4ade80" strokeWidth="5" strokeLinecap="round" /></Tv><T x={430} y={182} t={16} b>Que no diga</T><T x={430} y={204} t={16} b>“silencio” 🔇</T></g>
const Reproductor = ({ titulo, opciones, elegir }) => <Tv fondo="#312e81"><rect x="250" y="30" width="166" height="150" rx="9" fill="#0f172a" /><T x={333} y={56} t={16} c="#fff" b>{titulo}</T>{opciones.map((o, i) => <g key={o}><rect x="262" y={66 + i * 36} width="142" height="30" rx="5" fill={o === elegir ? OSCURO : '#334155'} /><T x={333} y={87 + i * 36} t={16} c="#fff" b={o === elegir}>{o}</T></g>)}<Play x={180} y={104} r={24} c="#4f46e5" /></Tv>
const Otros = () => <g><Tv x={30} w={150} h={98} y={56}><T x={105} y={110} t={15} c="#fff">Otro televisor</T><Mal x={180} y={56} r={18} /></Tv><Celular x={222} w={76} y={34} h={146}><T x={260} y={112} t={13}>Celular</T><Mal x={298} y={40} r={18} /></Celular><Tv x={350} w={160} h={104} y={52}><Play x={430} y={104} r={18} c={VERDE} /><Bien x={510} y={54} r={18} /></Tv><T x={150} y={226} t={17} b c={ROJO}>Ciérrala aquí</T><T x={430} y={226} t={17} b c={VERDE}>Solo en el tuyo</T></g>
const Aviso = ({ texto, boton, nota }) => <Tv><rect x="142" y="44" width="256" height="122" rx="10" fill="#fff" /><T x={270} y={84} t={18} b>{texto}</T>{boton ? <g><rect x="204" y="106" width="132" height="38" rx="7" fill={OSCURO} /><T x={270} y={131} t={17} c="#fff" b>{boton}</T></g> : <g><Bien x={176} y={126} /><T x={200} y={132} t={18} b c={VERDE} a="start">{nota}</T></g>}</Tv>
const Apps = () => <Tv>{Array.from({ length: 12 }, (_, i) => { const x = 124 + (i % 4) * 74; const y = 28 + Math.floor(i / 4) * 56; const si = i === 9; return <g key={i}><rect x={x} y={y} width="66" height="46" rx="6" fill={si ? OSCURO : '#334155'} stroke={si ? '#fff' : 'none'} strokeWidth="3" />{si && <><T x={x + 33} y={y + 21} t={11.5} c="#fff" b>Aplicación</T><T x={x + 33} y={y + 36} t={11.5} c="#fff" b>de TV</T></>}</g> })}<Flecha x={60} y={163} largo={128} /></Tv>
const NoBorrar = ({ boton = 'Desinstalar' }) => <g><Tv><rect x="190" y="46" width="160" height="62" rx="8" fill={OSCURO} /><T x={270} y={83} t={17} c="#fff" b>Aplicación de TV</T><rect x="162" y="126" width="216" height="36" rx="7" fill="#64748b" /><T x={258} y={150} t={16} c="#fff" b>{boton}</T><Mal x={376} y={144} r={20} /></Tv></g>
const Codigo = () => <Tv><T x={270} y={52} t={16} c="#fff">Registra tu Fire TV</T><rect x="160" y="72" width="220" height="62" rx="9" fill="#fff" stroke={NARANJA} strokeWidth="5" /><T x={270} y={114} t={32} b>A B C 1 2 3</T><T x={270} y={170} t={16} c="#cbd5e1">amazon.com/code</T></Tv>
const CelularControl = () => <g><Celular x={70} w={130} y={5} h={240}><T x={135} y={42} t={13} b>Amazon Fire TV</T><circle cx="135" cy="112" r="42" fill="#e2e8f0" /><circle cx="135" cy="112" r="17" fill={TINTA} />{[-36, 0, 36].map(d => <circle key={d} cx={135 + d} cy="186" r="13" fill="#e2e8f0" />)}<Casa x={135} y={186} c={TINTA} /></Celular><Ondas x={214} y={112} /><Tv x={300} w={210} h={132} y={40}><Bien x={405} y={106} r={24} /></Tv><T x={405} y={224} t={16} b>El mismo wifi en los dos</T></g>
const CelularWifi = () => <g><Router x={120} y={130} tipo="router" /><Ondas x={196} y={120} /><Celular x={300} w={130} y={5} h={240}><T x={365} y={50} t={15} b>¿Abre páginas?</T><rect x="318" y="68" width="94" height="12" rx="4" fill="#cbd5e1" /><rect x="318" y="90" width="94" height="52" rx="6" fill="#e2e8f0" /><rect x="318" y="152" width="70" height="12" rx="4" fill="#cbd5e1" /><Bien x={342} y={202} /><Mal x={390} y={202} /></Celular></g>
const ClaveWifi = () => <g><rect x="24" y="54" width="230" height="136" rx="14" fill={TINTA} /><rect x="46" y="78" width="186" height="88" rx="5" fill="#fff" /><T x={139} y={106} t={15}>Wifi: MiCasa</T><T x={139} y={134} t={17} b c="#c2410c">Clave: Ab3dE9</T><T x={139} y={216} t={15} b>Etiqueta debajo del router</T><Flecha x={262} y={120} largo={42} /><Tv x={326} w={192} h={126} y={50}><T x={422} y={84} t={15} c="#fff" b>MiCasa</T><rect x="344" y="98" width="156" height="32" rx="5" fill="#fff" /><T x={422} y={120} t={17} b>Ab3dE9</T></Tv></g>
const Llamar = () => <g><Celular x={205}><circle cx="270" cy="88" r="30" fill="#e2e8f0" /><T x={270} y={96} t={24}>📞</T><T x={270} y={148} t={15} b>Operador</T><T x={270} y={168} t={15} b>de internet</T><circle cx="270" cy="204" r="17" fill={VERDE} /></Celular></g>

export const ESCENAS = {
  fireEntrada: FireEntrada, fireListo: FireListo, fireFila: FireFila, fireCuadros: FireCuadros, fireLista: FireLista, fireConfirmar: FireConfirmar, fireSiete: FireSiete, tienda: Tienda, downloader: Downloader, boxInicio: BoxInicio, boxLista: BoxLista, celular: Ajustes,
  desenchufar: Desenchufar, reloj: RelojGrande, video: Video, canal: Canal, foto: Foto, fotoControl: FotoControl, cerrar: Cerrar, chat: Chat,
  datos: Datos, confusos: Confusos, compartir: Compartir, pilas: Pilas, control: Control, pared: Pared, fuente: Fuente, puertos: Puertos,
  logo: Logo, cable: Cable, enfriar: Enfriar, aire: LugarAire, luz: Luz, apuntar: Apuntar, mouse: Mouse, cerca: Cerca, volumen: Volumen,
  reproductor: Reproductor, otros: Otros, aviso: Aviso, apps: Apps, noBorrar: NoBorrar, codigo: Codigo, celularControl: CelularControl,
  combo: Combo, sacarPilas: SacarPilas, sincronizado: Sincronizado, camara: Camara, celularWifi: CelularWifi, claveWifi: ClaveWifi, llamar: Llamar,
}

// Quién tomó cada foto y con qué licencia. Las de dominio público también se nombran
export const AUTORES = {
  fire: { que: 'Fire TV', autor: 'JulianVilla26', licencia: 'CC BY-SA 4.0' },
  control: { que: 'control', autor: 'www.hdmi-experte.com', licencia: 'CC BY 4.0' },
  cable: { que: 'cable corto', autor: 'www.hdmi-experte.com', licencia: 'CC BY 4.0' },
  puertos: { que: 'entradas HDMI', autor: 'PantheraLeo1359531', licencia: 'CC BY 4.0' },
  router: { que: 'router', autor: 'Florian838', licencia: 'CC BY 4.0' },
  box: { que: 'TV Box', autor: 'Tzah', licencia: 'dominio público' },
  pilas: { que: 'pilas', autor: 'Renato Schmidt', licencia: 'dominio público' },
}
// Qué fotos muestra un paso (creditos.test.jsx lo compara con lo que se dibuja)
const EQUIPO_DE = { cable: 'fire', cerca: 'router', celularWifi: 'router', aire: 'box', apuntar: 'box', fotoControl: 'box' }
const CON_EQUIPO = new Set(['desenchufar', 'pared', 'puertos', 'enfriar'])
const CON_CONTROL = new Set(['control', 'combo', 'sincronizado'])
export function fotosDe({ escena, datos = {} }) {
  const l = []
  if (escena === 'puertos') l.push('puertos')
  if (escena === 'puertos' && datos.extension) l.push('cable')
  else if (CON_EQUIPO.has(escena)) l.push(datos.equipo || 'fire')
  else if (EQUIPO_DE[escena]) l.push(EQUIPO_DE[escena])
  if (CON_CONTROL.has(escena)) { const c = datos.tipo || 'fire'; if (FOTOS_CONTROL[c]) l.push(c === 'fire' ? 'fire' : 'control') }
  if (escena === 'pilas' || escena === 'sacarPilas') l.push('pilas')
  return l
}
export function creditos(pasos) {
  const l = [...new Set(pasos.flatMap(fotosDe))].map(k => AUTORES[k])
  return l.length ? `Fotos de Wikimedia Commons, recortadas y con marcas: ${l.map(a => `${a.que}, ${a.autor} (${a.licencia})`).join('; ')}` : ''
}

export function Dibujo({ escena, datos }) {
  const Escena = ESCENAS[escena]
  return <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} aria-hidden="true" style={{ display: 'block' }}><Escena {...datos} /></svg>
}
