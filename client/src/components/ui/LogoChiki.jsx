// El logo de la marca: la cabeza de Chiki en su cuadro oscuro, igual al ícono de la
// pantalla de inicio (public/icono-*.png). Quieto y con los colores escritos en el
// dibujo, para que salga igual dentro de las imágenes que se envían al cliente.
export function LogoChiki({ size = 32, className }) {
  return (
    <svg width={size} height={size} viewBox="0 0 160 160" className={className} style={{ flexShrink: 0 }} aria-hidden="true" focusable="false">
      <rect width="160" height="160" rx="38" fill="#0f172a" />
      <g transform="translate(7.2 27.4) scale(.91)">
        <rect x="30" y="20" width="100" height="84" rx="38" fill="#f8fafc" />
        <rect x="40" y="36" width="80" height="54" rx="25" fill="#1e293b" />
        <path d="M26 58Q26 6 80 6T134 58" fill="none" stroke="#f97316" strokeWidth="7" />
        <rect x="16" y="50" width="18" height="30" rx="8" fill="#f97316" /><rect x="126" y="50" width="18" height="30" rx="8" fill="#f97316" />
        <path d="M26 80Q28 106 56 107" fill="none" stroke="#94a3b8" strokeWidth="5" strokeLinecap="round" /><circle cx="59" cy="107" r="6" fill="#94a3b8" />
        <rect x="53" y="48" width="11" height="18" rx="5.5" fill="#fdba74" /><rect x="96" y="48" width="11" height="18" rx="5.5" fill="#fdba74" />
        <path d="M70 74q10 8 20 0" fill="none" stroke="#fdba74" strokeWidth="5" strokeLinecap="round" />
      </g>
    </svg>
  )
}
