// Mensajes de WhatsApp para los clientes afectados por una falla. El detalle, la
// causa y la solución que se anotan son internos: nunca van en el mensaje.
import { listar, saludoDe } from '../cuentasPadre/avisoCredenciales'
import { formatDate } from '../../../utils/excelUtils'

const QUE_PASA = {
  'Sin señal': 'está sin señal',
  'Se congela': 'se está congelando',
  'Faltan canales': 'tiene canales que no abren',
  'Clave o acceso': 'no te está dejando entrar',
  'Cuenta bloqueada': 'no te está dejando entrar',
}

export function mensajeFalla({ etapa, tipo, fecha, nombre, nicknames = [], reporto = false, nota }) {
  const cual = nicknames.length ? ` (${listar(nicknames)})` : ''
  const cuerpo = etapa === 'arreglada'
    ? [
        '✅ *Tu servicio ya está funcionando*',
        `Ya arreglamos la falla del ${formatDate(fecha)} en tu servicio${cual}.`,
        'Cierra la aplicación y vuelve a abrirla. Si algo sigue fallando, respóndenos este mensaje y lo revisamos contigo.',
      ]
    : [
        '🛠️ *Estamos trabajando en tu servicio*',
        `${reporto ? 'Recibimos tu reporte de' : 'Sabemos'} que tu servicio${cual} ${QUE_PASA[tipo] || 'está presentando una falla'}. Ya lo estamos revisando y te escribimos por aquí apenas quede listo.`,
        'Por ahora no tienes que hacer nada: no borres la aplicación ni cambies tus datos.',
      ]
  return [saludoDe({ nombre, nickname: nicknames[0] }), ...cuerpo, nota?.trim(), 'Gracias por tu paciencia. 📺'].filter(Boolean).join('\n\n')
}

// A quién escribirle. 'faltan': en el aviso, los que no lo han recibido; al
// arreglarse, los que sí supieron de la falla y aún no saben que ya quedó.
export function clientesPorAvisar(clientes, etapa, quienes) {
  if (quienes === 'todos') return clientes
  return clientes.filter(c => (etapa === 'arreglada' ? (c.avisado || c.reporto) && !c.arreglada : !c.avisado))
}
