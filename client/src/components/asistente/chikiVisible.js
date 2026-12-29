// ¿Chiki anda por la página, o lo ocultaron en este equipo?
const CLAVE = 'chikisdtv:chiki'
export const chikiVisible = () => { try { return localStorage.getItem(CLAVE) !== 'no' } catch { return true } }
export const guardarChiki = (v) => { try { localStorage.setItem(CLAVE, v ? 'si' : 'no') } catch { /* sin almacenamiento: vale solo por ahora */ } }
