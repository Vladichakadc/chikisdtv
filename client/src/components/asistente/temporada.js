// Cómo se viste Chiki según la fecha del equipo (sin React, para probarlo). Las
// fechas son las de Colombia; fuera de temporada anda con lo suyo. Los trajes
// están dibujados en trajesChiki.jsx.
const md = (f) => (f.getMonth() + 1) * 100 + f.getDate()

// Domingo de Pascua (método de Gauss, calendario gregoriano)
export function pascua(anio) {
  const a = anio % 19, b = Math.floor(anio / 100), c = anio % 100, d = Math.floor((8 * b + 13) / 25)
  const h = (19 * a + b - Math.floor(b / 4) - d + 15) % 30, m = Math.floor((a + 11 * h) / 319)
  const l = (2 * (b % 4) + 2 * Math.floor(c / 4) - (c % 4) - h + m + 32) % 7, mes = Math.floor((h - m + l + 90) / 25)
  return new Date(anio, mes - 1, (h - m + l + mes + 19) % 32)
}
const dias = (a, b) => Math.round((Date.UTC(a.getFullYear(), a.getMonth(), a.getDate()) - Date.UTC(b.getFullYear(), b.getMonth(), b.getDate())) / 86400000)
// Amor y Amistad: tercer sábado de septiembre
const amorYAmistad = (anio) => 15 + ((6 - new Date(anio, 8, 15).getDay() + 7) % 7)

const FIJAS = [
  [101, 101, 'anionuevo'], [102, 106, 'reyes'], [107, 125, 'vacaciones'], [210, 214, 'enamorados'], [401, 531, 'lluvias'], [615, 715, 'vacaciones'],
  [716, 720, 'patria'], [805, 807, 'patria'], [808, 831, 'cometas'], [1001, 1014, 'lluvias'], [1015, 1031, 'halloween'], [1101, 1130, 'lluvias'], [1201, 1230, 'navidad'], [1231, 1231, 'anionuevo'],
]
export function temporadaDe(f = new Date()) {
  const p = dias(f, pascua(f.getFullYear())), x = md(f)
  if (p >= -50 && p <= -47) return 'carnaval'
  if (p >= -7 && p <= 0) return 'vacaciones'
  if (f.getMonth() === 8) { const d = amorYAmistad(f.getFullYear()); if (f.getDate() > d - 7 && f.getDate() <= d) return 'enamorados' }
  return FIJAS.find(([a, b]) => x >= a && x <= b)?.[2] || null
}
