// Textos del registro de accesos a claves. Motivos: server/services/bitacoraCredenciales.js
export const MOTIVOS = {
  asistente: 'Vio la clave con Chiki',
  cuentas_padre: 'Vio claves en Cuentas Padre',
  edicion_cuenta: 'Vio la clave al editar una cuenta',
  exportar_cuentas_padre: 'Descargó el Excel de Cuentas Padre',
  aviso_mantenimiento: 'Abrió el aviso de cambio de clave',
  tabla: 'Vio claves en Planificador o Suscripciones',
  estatus: 'Vio claves en Estatus Cliente',
  comprobante: 'Vio claves en un comprobante',
  edicion: 'Vio la clave al editar una pantalla',
  exportar_excel: 'Descargó el Excel del Planificador',
}
export const nombreMotivo = (m) => MOTIVOS[m] || m

export const fechaHora = (iso) => new Date(iso).toLocaleString('es-CO', {
  timeZone: 'America/Bogota', day: '2-digit', month: '2-digit', year: 'numeric', hour: 'numeric', minute: '2-digit',
})

// "M1, M2, M3 y 9 más"
export function resumenIds(ids, cantidad, max = 3) {
  if (!ids.length) return '—'
  const total = Math.max(cantidad || 0, ids.length)
  return ids.slice(0, max).join(', ') + (total > max ? ` y ${total - Math.min(max, ids.length)} más` : '')
}

export function filtrarAccesos(accesos, { motivos = [], texto = '' }) {
  const t = texto.trim().toLowerCase()
  return accesos.filter(a => (!motivos.length || motivos.includes(nombreMotivo(a.motivo)))
    && (!t || (a.usuarioEmail || '').toLowerCase().includes(t) || a.idPantallas.some(id => String(id).toLowerCase().includes(t))))
}
