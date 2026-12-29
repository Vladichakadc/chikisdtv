// Datos de acceso listos para copiar o mandar. Al cliente solo le va lo suyo: ni
// el código de la cuenta padre ni su vencimiento.
import { APP_NOMBRE, saludoDe } from '../../pages/admin/cuentasPadre/avisoCredenciales'

const fecha = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ''); return m ? `${m[3]}/${m[2]}/${m[1]}` : null }

// Lo que se ve en la tarjeta, en orden: [título, valor]
export function datosDe({ cuentaId, usuario, contrasena, fechaFin }, cliente) {
  const nicks = (cliente?.pantallas || []).map(p => p.nickname).filter(Boolean), vence = (cliente?.pantallas || []).map(p => p.vence).filter(Boolean).sort()[0]
  return [
    ...(cliente ? [] : [['Cuenta', cuentaId]]),
    ['Usuario', usuario], ['Contraseña', contrasena],
    ...(cliente ? [[nicks.length > 1 ? 'Perfiles' : 'Perfil', nicks.join(', ')], ['Vence', fecha(vence)]] : [['Vence', fecha(fechaFin)]]),
  ].filter(([t, v]) => v || t === 'Usuario' || t === 'Contraseña')
}

const ICONO = { Cuenta: '📺', Usuario: '👤', Contraseña: '🔑', Perfil: '📺', Perfiles: '📺', Vence: '📅' }
export function mensajeAccesos(datos, cliente) {
  const l = datosDe(datos, cliente).map(([t, v]) => `${ICONO[t]} ${t}: ${['Usuario', 'Contraseña'].includes(t) ? `\`${v || '—'}\`` : `*${v}*`}`)
  if (!cliente) return [`🔐 *Datos de acceso · ${APP_NOMBRE}*`, l.join('\n')].join('\n\n')
  return [
    saludoDe({ nombre: cliente.nombre, nickname: cliente.pantallas?.[0]?.nickname }), `🔐 *Tus datos de acceso a ${APP_NOMBRE}*`, l.join('\n'),
    'Escríbelos tal cual, respetando mayúsculas y minúsculas. Por favor no los compartas.',
  ].join('\n\n')
}
