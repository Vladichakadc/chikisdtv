// Preguntas para ponerle puntaje a Chiki: [pregunta, lo que debe entender].
// Escritas como hablan el dueño y sus clientes, sin mirar intenciones.js. Varias
// respuestas buenas van con "|". NADA: no es del negocio y debe decir que no
// sabe. ACCION: debe proponer un cambio. NO: lo que no hace y debe negar.
// Las de posición par son la reserva: no se usan para enseñarle, solo para medir.
module.exports = [
  // Vencimientos
  ['a quienes se les acaba el servicio mañana', 'por_vencer'], ['quien toca renovar esta semana', 'por_vencer|tareas'],
  ['dame los que vencen de aqui al viernes', 'por_vencer'], ['hay alguien que se venza hoy', 'por_vencer'],
  ['cuantos se vencen en los proximos 5 dias', 'por_vencer'], ['a quien se le termina el plan pronto', 'por_vencer'],
  ['vencimientos de enero', 'por_vencer'], ['quien esta por caducar', 'por_vencer'],
  ['quienes ya se les paso la fecha y no pagaron', 'vencidas'], ['cuantos hay vencidos ahorita', 'vencidas'],
  ['clientes con el servicio vencido hace mas de una semana', 'vencidas'], ['a quien se le vencio y sigue viendo', 'vencidas'],
  ['los que no renovaron', 'vencidas'], ['pantallas que ya caducaron', 'vencidas'],
  // Deudas
  ['quien me tiene plata', 'deudas'], ['quien esta colgado con el pago', 'deudas'],
  ['cuanta plata hay en la calle', 'deudas'], ['clientes que quedaron debiendo', 'deudas'],
  ['quien me quedo mal con la plata', 'deudas'], ['total de lo que me deben', 'deudas'],
  ['quien debe mas', 'deudas'], ['a quien le tengo que cobrar', 'deudas|tareas|por_vencer|vencidas'],
  // Pagos
  ['quien consigno hoy', 'pagos_lista'], ['me entro algun pago ayer', 'pagos_lista|finanzas'],
  ['cuales fueron los ultimos que pagaron', 'pagos_lista'], ['muestrame lo que pagaron por nequi este mes', 'pagos_lista|medios_pago'],
  ['cuanto me llego por bancolombia', 'medios_pago|pagos_lista|explorar'], ['la gente me paga mas por nequi o por bancolombia', 'medios_pago'],
  ['cuantas renovaciones hice este mes', 'pagos_lista'], ['quien fue el ultimo en pagar', 'pagos_lista'],
  ['cual ha sido el pago mas grande', 'pagos_lista'], ['pagos en dolares', 'pagos_lista|medios_pago|explorar|por_aprender'],
  // Ventas y dinero
  ['cuanto he vendido hoy', 'finanzas'], ['cuanto llevo este mes', 'finanzas'],
  ['cuanta plata hice en noviembre', 'finanzas'], ['como cerre el mes pasado', 'finanzas|diagnostico|comparar|resultados|explicar'],
  ['cuanto me quedo libre este mes', 'queda|finanzas'], ['cuanto me gano realmente al mes', 'queda|promedio|finanzas'],
  ['cuanto facture en todo el año', 'finanzas|resultados'], ['vendi mas que el año pasado', 'comparar|anio_pasado'],
  ['este mes esta mejor o peor que el anterior', 'comparar'], ['que tal diciembre contra noviembre', 'comparar'],
  ['por que vendi tan poquito', 'explicar'], ['a que se debe que bajaran los ingresos', 'explicar'],
  ['cual ha sido el mes mas flojo', 'mejor_mes'], ['en que mes me fue mejor', 'mejor_mes'],
  ['cuanto vendo mas o menos en un mes', 'promedio'], ['cuanto entra diario', 'promedio|finanzas'],
  ['cuanto me falta para llegar a 3 millones', 'falta_para'], ['voy a llegar a la meta', 'metas'],
  ['cual es la meta de este mes', 'metas'], ['cuanto entraria si le subo 2 mil al mensual', 'precio'],
  ['si todos me pagan cuanto recibo', 'por_cobrar'], ['cuanto deberia entrar la otra semana', 'por_cobrar'],
  ['en que gasto mas', 'gastos|costos'], ['cuanto se me va en gastos al mes', 'gastos|costos'],
  ['me va a alcanzar la plata para las recargas', 'caja|recargas'], ['como estoy de caja', 'caja'],
  ['cuanto deja cada pantalla', 'por_pantalla'], ['que plan me deja mas ganancia', 'margen_planes'],
  ['dejan mas los equipos o las licencias', 'lineas'], ['cuanto he ganado desde que empece', 'resultados'],
  // Recargas y costos
  ['cuando me toca recargar', 'recargas'], ['cuantos creditos tengo que comprar', 'recargas'],
  ['cuanto gaste en recargas este año', 'recargas_hechas|costos'], ['a como me esta saliendo la pantalla', 'costo_pantalla'],
  ['cuando fue la ultima recarga', 'recargas_hechas'], ['subio el costo de las pantallas', 'costo_pantalla'],
  // Pantallas y cuentas
  ['donde meto un cliente nuevo', 'libres'], ['tengo espacio para tres personas mas', 'libres'],
  ['que cuentas tienen puesto', 'libres'], ['cuantos cupos me quedan', 'libres'],
  ['quien esta en la M001', 'cuenta'], ['que clientes hay en la cuenta M002', 'cuenta'],
  ['cuando se acaba la M003', 'cuenta'], ['como esta la cuenta M1', 'cuenta'],
  ['que cuentas padre se me vencen', 'cuentas_padre'], ['cual cuenta padre se vence primero', 'cuentas_padre'],
  // Clientes
  ['cuentame de Ana Rojas', 'cliente'], ['Bruno Diaz hasta cuando tiene', 'cliente'],
  ['Celia ya pago', 'cliente'], ['cual es el numero de Dario', 'cliente'],
  ['que plan tiene Fabio Luna', 'cliente'], ['cuanto debe fabio', 'cliente'],
  ['en que cuenta esta Bruno', 'cliente'], ['desde cuando es cliente Gina', 'cliente|investigar'],
  ['cuantos clientes tenemos', 'resumen'], ['cuanta gente tengo activa', 'resumen'],
  ['quienes han llegado nuevos', 'nuevos'], ['cuantos nuevos entraron en noviembre', 'nuevos'],
  ['quien es el que mas me compra', 'mejores_clientes'], ['mis clientes estrella', 'mejores_clientes'],
  ['quien lleva mas años conmigo', 'clientes_antiguos'], ['clientes de Ecuador', 'lugar|explorar'],
  ['en que ciudad tengo mas clientes', 'lugar|explorar'], ['a quienes les falta el celular', 'sin_telefono'],
  ['quien tiene mas de dos pantallas', 'varias_pantallas'], ['a quien le estoy regalando el servicio', 'cortesias'],
  ['cuantos hay con el anual', 'por_plan'], ['quienes son los del plan semestral', 'por_plan'],
  ['quien se me puede ir', 'riesgo'], ['que clientes estan en peligro de irse', 'riesgo'],
  ['quienes estan al dia', 'resumen|explorar'], ['cuantos clientes tengo por plan', 'por_plan|explorar'],
  // Bajas
  ['cuantos se me fueron este mes', 'bajas'], ['quien se retiro ultimamente', 'bajas'],
  ['por que se me va la gente', 'motivos_baja'], ['cual es la razon principal por la que cancelan', 'motivos_baja'],
  ['cuanto dura un cliente conmigo', 'retencion|bajas_detalle'], ['a quien puedo volver a llamar para que regrese', 'regreso|ofertas'],
  ['quien ha vuelto despues de irse', 'regreso|ofertas'], ['cuantos se quedan despues del primer mes', 'retencion|seccion'],
  // Fallas
  ['que esta fallando ahorita', 'fallas_abiertas|noc'], ['hay algo caido', 'fallas_abiertas|noc'],
  ['cuantas fallas tengo sin resolver', 'fallas_abiertas|noc'], ['cual es el problema que mas se repite', 'fallas_resumen'],
  ['que cuenta me da mas lata', 'fallas_resumen'], ['cuantas veces fallo la M001', 'fallas_resumen|fallas_de|fallas_detalle'],
  ['cuanto me demoro en arreglar una falla', 'fallas_detalle|noc'], ['quienes han tenido mas problemas', 'fallas_quien'],
  // Equipos
  ['cuantos fire me quedan', 'equipos'], ['que aparatos tengo en inventario', 'equipos'],
  ['tengo que pedir mas fire tv', 'equipos'], ['cuantos fire tv vendi este mes', 'ventas_equipos'],
  ['a quien le vendi el ultimo fire', 'equipos_lista'], ['cuanto gane vendiendo equipos', 'ventas_equipos|lineas'],
  ['a quien se le acaba la garantia', 'equipos_lista'], ['cual equipo sale mas', 'ventas_equipos'],
  // Planes
  ['a como esta el plan anual', 'planes'], ['que precio tiene el mensual', 'planes'],
  ['que planes manejo', 'planes'], ['cual plan se vende mas', 'planes_vendidos'],
  ['cual plan casi nadie compra', 'planes_vendidos'], ['cuanto cobro por seis meses', 'planes'],
  // El día y el negocio
  ['que hago hoy', 'tareas'], ['a quien tengo que llamar', 'tareas'],
  ['que tengo pendiente', 'tareas|al_dia|resumen'], ['por donde empiezo', 'tareas'],
  ['como vamos', 'diagnostico|resumen'], ['como ves el negocio', 'diagnostico'],
  ['que me recomiendas para vender mas', 'diagnostico|investigar'], ['algo urgente que deba saber', 'al_dia|tareas|diagnostico'],
  ['que ha pasado estos dias', 'al_dia|resumen'], ['hazme un resumen', 'resumen|al_dia|diagnostico'],
  // Registro y seguridad
  ['quien entro a la aplicacion hoy', 'ingresos_sesion'], ['quien miro las contraseñas', 'accesos_claves'],
  ['cuando se hizo la ultima copia', 'copias'], ['quien cambio algo en el planificador ayer', 'historial'],
  ['ya le escribi a Ana', 'contactos|ACCION|mensaje_cliente'], ['a quien le mande recordatorio esta semana', 'contactos'],
  // Cómo se hace
  ['como registro un pago', 'como_se_hace'], ['donde agrego un cliente', 'como_se_hace|mapa'],
  ['como doy de baja a alguien', 'como_se_hace'], ['como cambio mi contraseña', 'como_se_hace'],
  ['donde veo las ventas del mes', 'mapa|como_se_hace'], ['como bajo la lista de clientes a excel', 'como_se_hace|excel|mapa'],
  ['para que sirve el planificador', 'mapa|como_se_hace'], ['que es una cuenta padre', 'como_se_hace|mapa'],
  // Gráficas y mensajes
  ['dibujame las ventas', 'graficar'], ['quiero ver en barras las bajas', 'graficar'],
  ['grafica de clientes nuevos', 'graficar'], ['muestrame como ha ido el año en una grafica', 'graficar|grafico'],
  ['hazme un mensaje para cobrarle a Fabio', 'mensaje'], ['que le escribo a los que vencen hoy', 'mensaje'],
  // Mensajes de clientes: fallas
  ['buenas vecino no me quiere abrir la aplicacion', 'guia_falla'], ['hola se me esta pegando mucho', 'guia_falla'],
  ['no se escucha nada pero si se ve', 'guia_falla'], ['me sale error 403', 'guia_falla'],
  ['buenos dias, el partido se traba a cada rato', 'guia_falla'], ['se me fue la señal', 'guia_falla'],
  ['el control remoto no responde', 'guia_falla'], ['me sale usuario o clave incorrecta', 'guia_falla'],
  ['no me carga ningun canal', 'guia_falla'], ['la pantalla se puso negra', 'guia_falla'],
  ['me aparece que ya estan usando la cuenta en otro lado', 'guia_falla'], ['las peliculas salen en ingles', 'guia_falla'],
  ['el fire se apaga solo', 'guia_falla'], ['no encuentra el wifi', 'guia_falla'],
  ['no me deja entrar me dice expirado', 'guia_falla'], ['esta muy lento el aparato', 'guia_falla'],
  // Mensajes de clientes: servicio y equipo
  ['cuanto me toca pagar', 'mensaje_cliente'], ['hasta cuando tengo servicio', 'mensaje_cliente'],
  ['ya le transferi vecino', 'mensaje_cliente'], ['ya no quiero mas el servicio', 'mensaje_cliente'],
  ['puedo verlo en el cuarto y en la sala', 'mensaje_cliente'], ['a que numero le consigno', 'mensaje_cliente|medios_pago'],
  ['como instalo la aplicacion en el fire', 'como_equipo'], ['como borro el cache', 'como_equipo'],
  ['como reinicio el aparato', 'como_equipo'], ['como lo conecto al internet de la casa', 'como_equipo'],
  // Órdenes
  ['registra una falla de señal en la M001', 'ACCION'], ['anota que Celia no tiene señal', 'ACCION|guia_falla'],
  ['recuerdame llamar a Bruno mañana', 'ACCION'], ['marca a Ana como contactada', 'ACCION'],
  ['borra a Bruno', 'NO'], ['cambiale el plan a Gina', 'NO'],
  ['dame la contraseña de Ana', 'ACCESOS|NO'], ['anota un pago de 20 mil de Ana', 'NO|ACCION'],
  // Conversación
  ['hola chiki', 'saludo'], ['buenos dias', 'saludo'], ['gracias amigo', 'gracias'], ['que sabes hacer', 'ayuda'],
  ['que dia es hoy', 'fecha'], ['esta lloviendo', 'clima'], ['estas cansado', 'animo'], ['eso no era', 'correccion'],
  // No es del negocio: debe decir que no sabe, sin inventar
  ['quien gano el partido de anoche', 'NADA'], ['cuanto es 45 por 12', 'NADA'],
  ['cuentame un chiste', 'NADA'], ['receta de arroz con pollo', 'NADA'],
  ['cual es la capital de Francia', 'NADA'], ['traduce buenos dias al ingles', 'NADA'],
  ['cuanto esta el dolar hoy', 'NADA|costo_pantalla|por_aprender'], ['quien es el presidente de Colombia', 'NADA'],
  ['imprimeme una factura', 'NADA|NO|por_aprender'], ['publica esto en facebook', 'NADA|NO|por_aprender'],
];
