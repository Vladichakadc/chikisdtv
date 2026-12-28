// Arma el texto con las plantillas que ya usan Tareas de hoy y el Planificador
import { contactosDe, mensajeCobro } from '../../pages/admin/dashboard/tareas'
import { prepararRenovacion } from '../../pages/admin/planificador/renovacion'

export function armarMensaje(m) {
  if (m.tipo === 'cobro') return { texto: mensajeCobro({ motivos: m.motivos }), contactos: (canal) => contactosDe(m.motivos, canal) }
  const { mensaje, etapa } = prepararRenovacion(m.row, m.datos)
  return { texto: mensaje, contactos: (canal) => [{ idPantalla: m.row.idPantalla, tipo: 'renovacion', canal, etapa }] }
}
