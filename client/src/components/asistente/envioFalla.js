// Los tres mensajes de una falla, con las plantillas de Fallas y Soporte
import { clientesPorAvisar, mensajeFalla } from '../../pages/admin/fallas/mensajes'

export const etapaDe = (cual) => (cual === 'arreglada' ? 'arreglada' : 'aviso')

// Los pasos solo sirven a quien reportó: si falló toda la cuenta no dependen de él
export const opcionesEnvio = (e) => [['recibido', 'Lo revisamos'], ...(e.clientes.some(c => c.reporto) ? [['pasos', 'Pasos']] : []), ['arreglada', 'Ya quedó']]

// Con uno solo siempre se puede volver a escribir; con varios, los que faltan
export function colaDe(e, cual) {
  const l = cual === 'pasos' ? e.clientes.filter(c => c.reporto) : e.clientes
  if (l.length < 2) return l
  // Sin avisos previos, a todos les sirve saber que ya quedó
  return cual === 'arreglada' && !l.some(c => c.avisado || c.reporto) ? l.filter(c => !c.arreglada) : clientesPorAvisar(l, etapaDe(cual), 'faltan')
}

export const armarEnvio = (e, c, cual, { equipo, control } = {}) =>
  mensajeFalla({ ...c, etapa: etapaDe(cual), tipo: e.tipo, fecha: e.fecha, conPasos: cual === 'pasos', equipo, control })
