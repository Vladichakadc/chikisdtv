// Mensajes de WhatsApp para los clientes afectados por una falla. El detalle, la
// causa y la solución que se anotan son internos: nunca van en el mensaje.
import { listar, saludoDe } from '../cuentasPadre/avisoCredenciales'
import { formatDate } from '../../../utils/excelUtils'
import { pasosNivel1, revisamosNosotros } from './nivel1'

// Sigue a "tu servicio…"
export const QUE_PASA = {
  'Sin señal': 'está sin señal',
  'Se congela': 'se está congelando',
  'Pantalla negra': 'abre pero muestra la pantalla negra',
  'Imagen borrosa o pixelada': 'se está viendo borroso',
  'Sin sonido': 'se ve pero no tiene sonido',
  'Sonido desfasado de la imagen': 'tiene el sonido desfasado de la imagen',
  'Faltan canales': 'tiene canales que no abren',
  'Películas o series no abren': 'tiene películas o series que no abren',
  'Guía de programación vacía': 'no está mostrando la guía de programación',
  'Audio o subtítulos en otro idioma': 'tiene el audio o los subtítulos en otro idioma',
  'Clave o acceso': 'no te está dejando entrar',
  'Cuenta bloqueada': 'no te está dejando entrar',
  'Límite de dispositivos': 'muestra un aviso de límite de dispositivos',
  'Aparece vencida estando al día': 'aparece vencido aunque estás al día',
  'Pide iniciar sesión de nuevo': 'está pidiendo iniciar sesión de nuevo',
  'La aplicación no abre': 'tiene una falla: la aplicación no abre',
  'La aplicación se cierra sola': 'tiene una falla: la aplicación se cierra sola',
  'La aplicación pide actualizar': 'tiene una falla: la aplicación pide actualizarse',
  'La aplicación ya no aparece': 'tiene una falla: la aplicación ya no aparece en el equipo',
  'Error al instalar o actualizar la aplicación': 'tiene una falla al instalar o actualizar la aplicación',
  'FlujoTV: error 500': 'muestra el error 500',
  'FlujoTV: error 506': 'muestra el error 506',
  'FlujoTV: error 508': 'muestra el error 508',
  'FlujoTV: error 509': 'muestra el error 509',
  'FlujoTV: error 513': 'muestra el error 513',
  'FlujoTV: Time Out': 'no logra conectarse',
  'Fire TV: bloquea la aplicación': 'tiene una falla: el Fire TV está bloqueando la aplicación',
  'Fire TV: no deja instalar aplicaciones': 'tiene una falla: el Fire TV no deja instalar la aplicación',
  'Fire TV: pide cuenta de Amazon': 'tiene una falla: el Fire TV está pidiendo la cuenta de Amazon',
  'Fire TV: no enciende o se queda en el logo': 'tiene una falla: el Fire TV no termina de encender',
  'Fire TV: se reinicia o se calienta': 'tiene una falla: el Fire TV se reinicia o se calienta',
  'Fire TV: lento o sin espacio': 'tiene una falla: el Fire TV está lento o sin espacio',
  'Fire TV: el control no responde': 'tiene una falla: el control del Fire TV no responde',
  'Fire TV: el televisor no lo detecta': 'tiene una falla: el televisor no detecta el Fire TV',
  'Downloader: no aparece en la tienda': 'no se puede instalar porque Downloader no aparece en la tienda',
  'Downloader: sin permiso para instalar': 'no se puede instalar porque al equipo le falta un permiso',
  'Downloader: el código no abre o no descarga': 'no se puede instalar porque el código de Downloader no descarga',
  'Downloader: dice aplicación no instalada': 'no se puede instalar: sale el aviso «aplicación no instalada»',
  'Downloader: error al analizar el paquete': 'no se puede instalar: sale un error al analizar el paquete',
  'TV Box: no enciende o se queda en el logo': 'tiene una falla: el TV Box no termina de encender',
  'TV Box: se reinicia o se calienta': 'tiene una falla: el TV Box se reinicia o se calienta',
  'TV Box: lento o sin espacio': 'tiene una falla: el TV Box está lento o sin espacio',
  'TV Box: el control no responde': 'tiene una falla: el control del TV Box no responde',
  'TV Box: el televisor no lo detecta': 'tiene una falla: el televisor no detecta el TV Box',
  'TV Box: fecha y hora mal': 'tiene una falla: el TV Box tiene mal la fecha y la hora',
  'Android desactualizado o no compatible': 'tiene una falla: la versión de Android del equipo no es compatible',
  'El equipo no conecta al wifi': 'tiene una falla: el equipo no conecta al wifi',
  'Internet lento o inestable': 'tiene una falla: el internet está lento o inestable',
  'Solo falla con un operador de internet': 'solo está fallando con tu operador de internet',
}

// Si falló toda la cuenta no depende del cliente, así que solo van a quien reportó
export const pasosPara = ({ etapa, tipo, reporto, equipo, control }) => (etapa === 'aviso' && reporto ? pasosNivel1(tipo, equipo, control) : null)

export function mensajeFalla({ etapa, tipo, tipos = [tipo], desde, fecha, nombre, nicknames = [], reporto = false, nota, conPasos = true, equipo, control }) {
  const pasos = conPasos && pasosPara({ etapa, tipo, reporto, equipo, control })
  const cual = nicknames.length ? ` (${listar(nicknames)})` : ''
  const cuerpo = etapa === 'confirmar'
    ? [
        '🔎 *¿Tu servicio ya quedó funcionando?*',
        `${reporto ? `El ${formatDate(desde || fecha)} nos reportaste que` : `Te escribimos por la falla del ${formatDate(desde || fecha)}:`} tu servicio${cual} ${tipos.length === 1 && QUE_PASA[tipos[0]] ? QUE_PASA[tipos[0]] : 'está presentando fallas'}. Queremos confirmar que todo quedó bien.`,
        'Abre la aplicación, prueba un canal y respóndenos con un número:\n*1* si ya funciona\n*2* si sigue igual y quieres que nos conectemos contigo para resolverlo. Dinos a qué hora te queda bien.',
      ]
    : etapa === 'arreglada'
    ? [
        '✅ *Tu servicio ya está funcionando*',
        `Ya arreglamos la falla del ${formatDate(fecha)} en tu servicio${cual}.`,
        'Cierra la aplicación y vuelve a abrirla. Si algo sigue fallando, respóndenos este mensaje y lo revisamos contigo.',
      ]
    : pasos ? [
        '🛠️ *Vamos a solucionarlo paso a paso*',
        `Recibimos tu reporte de que tu servicio${cual} ${QUE_PASA[tipo] || 'está presentando una falla'}.${revisamosNosotros(tipo) ? ' También lo estamos revisando nosotros.' : ''}`,
        'Haz los pasos en orden, con calma. Si en alguno ya funciona, no sigas con los demás.',
        ...pasos.map((p, i) => `${p.inicia ? `*▶ PARTE ${p.seccion.numero}: ${p.seccion.titulo}*\n\n` : ''}*Paso ${i + 1}.* ${p.texto}`),
        'Al terminar, respóndenos con un número:\n*1* si ya funciona\n*2* si sigue igual, y dinos en qué paso quedaste',
      ]
    : [
        '🛠️ *Estamos trabajando en tu servicio*',
        `${reporto ? 'Recibimos tu reporte de' : 'Sabemos'} que tu servicio${cual} ${QUE_PASA[tipo] || 'está presentando una falla'}. Ya lo estamos revisando y te escribimos por aquí apenas quede listo.`,
        'Por ahora no tienes que hacer nada: no borres la aplicación ni cambies tus datos.',
      ]
  return [saludoDe({ nombre, nickname: nicknames[0] }), ...cuerpo, nota?.trim(), 'Gracias por tu paciencia. 📺'].filter(Boolean).join('\n\n')
}

// Cómo hacer algo que preguntó (COMO en nivel1.js): no hay falla que reportar
export function mensajeComo({ tipo, nombre, nicknames = [], equipo }) {
  return [
    saludoDe({ nombre, nickname: nicknames[0] }), `📺 *${tipo}*`, 'Haz los pasos en orden, con calma.',
    ...pasosNivel1(tipo, equipo).map((p, i) => `${p.inicia ? `*▶ PARTE ${p.seccion.numero}: ${p.seccion.titulo}*\n\n` : ''}*Paso ${i + 1}.* ${p.texto}`),
    'Si algo se ve distinto en tu pantalla, envíanos una foto y te guiamos.',
  ].join('\n\n')
}

// A quién escribirle. 'faltan': en el aviso, los que no lo han recibido; al
// arreglarse, los que sí supieron de la falla y aún no saben que ya quedó.
export function clientesPorAvisar(clientes, etapa, quienes) {
  if (quienes === 'todos') return clientes
  if (etapa === 'confirmar') return clientes.filter(c => !c.preguntado)
  return clientes.filter(c => (etapa === 'arreglada' ? (c.avisado || c.reporto) && !c.arreglada : !c.avisado))
}
