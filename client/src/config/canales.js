// Medios por los que llega un cliente (misma lista que server/utils/canales.js)
export const CANALES = ['Referido', 'WhatsApp', 'Instagram', 'Facebook', 'TikTok', 'Google', 'Volante o aviso', 'Otro']
export const SIN_CANAL = 'Sin registrar'

const txt = (v) => String(v ?? '').trim()

// Lo anotado manda. Si no hay nada anotado pero tiene quién lo refirió, llegó
// referido; en registros viejos ese campo a veces trae el medio ("Instagram").
export function canalDe(r) {
  const referido = txt(r.referido)
  return txt(r.canal) || (referido && (CANALES.find(c => c.toLowerCase() === referido.toLowerCase()) || 'Referido')) || SIN_CANAL
}
