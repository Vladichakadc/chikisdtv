// Lo que el asistente sabe CONSULTAR y cómo se lo puede pedir el equipo. Con
// estas frases aprende el motor (cerebro.js): para que entienda una pregunta
// nueva, basta agregarla aquí. Sin nombres de clientes ni datos reales.
//
// Las acciones que escriben NO están aquí a propósito: solo se activan con un
// verbo explícito (acciones.js), nunca porque el motor crea haberlo entendido.
const INTENCIONES = {
  saludo: ['hola', 'buenos dias', 'buenas tardes', 'buenas noches', 'que tal'],
  gracias: ['gracias', 'muchas gracias', 'perfecto gracias', 'listo gracias', 'te agradezco'],
  ayuda: ['ayuda', 'que puedes hacer', 'que sabes hacer', 'como funcionas', 'para que sirves', 'opciones', 'que te puedo preguntar', 'ayudame'],
  tareas: [
    'que tengo que hacer hoy', 'tareas de hoy', 'tareas pendientes', 'que hay pendiente', 'a quien tengo que llamar',
    'a quien debo escribir hoy', 'por donde empiezo', 'lista de tareas', 'a quien contacto hoy', 'a quien le cobro hoy', 'a quien hay que cobrarle hoy', 'que me falta por hacer', 'pendientes de hoy', 'pendientes del dia', 'a quien llamo primero', 'que hago hoy', 'a quien le escribo', 'cuales son mis pendientes', 'que debo hacer', 'con quien empiezo', 'clientes por contactar'],
  por_vencer: [
    'quien vence hoy', 'quienes vencen esta semana', 'que clientes vencen en 3 dias', 'vencimientos de manana', 'proximos vencimientos',
    'clientes por vencer', 'pantallas por vencer', 'a quien se le acaba el plan', 'proximas renovaciones', 'quien vence manana',
    'quienes renuevan esta semana', 'a quien se le termina el servicio', 'clientes que caducan pronto', 'quien se vence el viernes', 'quienes estan proximos a vencer', 'que vencimientos vienen', 'renovaciones de la semana', 'a quien le toca renovar', 'a quien le queda poco tiempo', 'que renovaciones vienen'],
  vencidas: ['los vencidos', 'clientes vencidos', 'pantallas vencidas', 'quien esta vencido', 'quienes ya vencieron', 'cuantas pantallas vencidas hay', 'quien no ha renovado', 'clientes que no han pagado', 'quien esta atrasado', 'clientes que no renovaron', 'atrasados', 'clientes caidos por falta de pago', 'los que ya se vencieron', 'a quien se le paso la fecha', 'quienes se quedaron sin pagar la renovacion', 'clientes con el servicio vencido'],
  deudas: ['quien me debe', 'quienes deben plata', 'clientes con deuda', 'cuanto me deben', 'cartera pendiente', 'deudas', 'deudores', 'saldos pendientes', 'quien debe dinero', 'quien no me ha pagado lo que debe', 'cuanta plata tengo en la calle', 'morosos', 'quien tiene saldo', 'clientes que me deben', 'cuanto hay por cobrar de deudas', 'quien quedo debiendo', 'plata que me deben', 'total que me deben', 'quien quedo mal con el pago'],
  libres: ['pantallas libres', 'cuantas pantallas libres hay', 'hay cupo', 'cupos disponibles', 'donde puedo ubicar un cliente nuevo', 'que cuentas tienen espacio', 'pantallas disponibles', 'ocupacion', 'donde meto un cliente nuevo', 'me queda espacio', 'pantallas para vender', 'cuantos cupos quedan', 'pantallas vacias', 'pantallas desocupadas', 'que pantallas puedo vender', 'que pantalla le doy a un cliente nuevo', 'cuantas pantallas sobran'],
  cuentas_padre: ['cuentas padre por vencer', 'que cuentas padre se vencen', 'cuentas padre vencidas', 'que cuentas debo recargar', 'recargas pendientes', 'estado de las cuentas padre'],
  cliente: ['busca al cliente', 'buscar cliente', 'ficha del cliente', 'informacion del cliente', 'datos del cliente', 'estado del cliente', 'cuando vence el cliente', 'cuanto debe el cliente', 'cuando pago el cliente', 'muestrame la ficha del cliente', 'telefono del cliente', 'cuando fue el ultimo pago del cliente', 'que plan tiene el cliente'],
  finanzas: [
    'cuanto vendi este mes', 'ingresos del mes', 'cuanto gane este mes', 'ganancia del mes', 'ventas del mes pasado', 'cuanto entro este mes',
    'como van las ventas', 'costos del mes', 'utilidad del mes', 'cuanto facture', 'cuanto he vendido', 'cuanta plata entro', 'cuanto hice el mes pasado', 'estoy ganando plata', 'cuanto vendi hoy', 'cuanto vendi ayer', 'cuanto vendi esta semana', 'ventas de hoy', 'ventas de enero', 'cuanto me quedo limpio', 'cuanto me quedo libre de costos', 'cuanto vendi este ano', 'ingresos del ano', 'ganancia del ano pasado', 'cuanto facture en enero'],
  bajas: ['cuantas bajas hubo este mes', 'bajas del mes', 'quien cancelo', 'clientes que se fueron', 'cancelaciones del mes pasado', 'quien se dio de baja', 'quienes se retiraron', 'cuantos clientes perdi', 'clientes perdidos', 'quien se fue', 'quien se retiro este mes', 'cuantas cancelaciones hubo', 'quienes nos dejaron', 'quien cancelo el servicio', 'quien dejo el servicio', 'lista de bajas', 'quienes no siguieron', 'quienes no quisieron seguir'],
  resumen: ['cuantos clientes tengo', 'clientes activos', 'resumen del dia', 'resumen general', 'cuantas pantallas activas hay', 'cuantas pantallas tengo', 'cuantas pantallas ocupadas hay', 'total de clientes', 'dame un resumen', 'cuantos clientes hay'],
  diagnostico: [
    'como va el negocio', 'como esta el negocio', 'como ves el negocio', 'como vamos', 'como estamos', 'que me recomiendas', 'que me aconsejas', 'dame un consejo', 'que deberia mejorar', 'que puedo mejorar',
    'en que estoy fallando con el negocio', 'que me debe preocupar', 'en que me enfoco', 'en que debo enfocarme', 'que es lo mas urgente', 'que es lo mas importante', 'analiza el negocio', 'como va la empresa', 'que esta mal', 'como vender mas', 'como gano mas plata', 'como mejoro las ganancias', 'como aumento las ventas',
  ],
  explicar: ['por que bajaron las ventas', 'por que subieron las ventas', 'por que gane menos', 'por que vendi menos', 'que cambio frente al mes anterior', 'que paso con las ventas', 'por que bajo el ingreso', 'por que entro menos plata', 'explicame las ventas', 'que cambio este mes', 'que paso con los ingresos', 'que paso con la plata', 'a que se debe la baja en ventas', 'a que se debe que vendi menos'],
  mejores_clientes: ['mejores clientes', 'cual es mi mejor cliente', 'quien compra mas', 'quien paga mas', 'top de clientes', 'clientes que mas pagan', 'cliente que mas ha pagado', 'quienes son los mejores', 'ranking de clientes', 'clientes mas importantes', 'quien me deja mas plata', 'cliente que mas compra'],
  planes_vendidos: ['que plan se vende mas', 'plan mas vendido', 'cual es el plan mas vendido', 'que plan prefieren los clientes', 'planes mas vendidos', 'que plan deja mas plata', 'cual plan compran mas', 'que planes compran los clientes', 'ventas por plan', 'se vende mas el plan mensual o el anual', 'se venden mas mensuales o anuales'],
  medios_pago: ['por donde me pagan', 'medios de pago', 'cuanto entro por nequi', 'cuanto entro por bancolombia', 'cuanto recibi por daviplata', 'con que me pagan mas', 'pagos por transferencia', 'cuanto recibi en efectivo', 'como pagan los clientes', 'pagos por nu', 'cuanto entro por paypal', 'por cual banco pagan mas'],
  mejor_mes: ['cual fue mi mejor mes', 'mejor mes', 'peor mes', 'en que mes vendi mas', 'en que mes vendi menos', 'mes con mas ventas', 'mes con mas ingresos', 'mes en que mas gane', 'en que mes me fue mejor', 'cual fue el peor mes', 'mejor mes del ano'],
  nuevos: ['clientes nuevos', 'cuantos clientes nuevos entraron', 'activaciones del mes', 'quienes son nuevos', 'cuantas activaciones hubo', 'clientes que llegaron este mes', 'nuevos clientes de la semana', 'cuantos clientes gane'],
  por_cobrar: ['cuanto espero recibir', 'cuanto entraria si todos renuevan', 'cuanto entra si todos renuevan', 'cuanta plata va a entrar', 'cuanto va a entrar esta semana', 'cuanto deberia entrar', 'cuanto recibo por renovaciones', 'ingreso esperado', 'cuanto me va a entrar en los proximos dias', 'valor de las renovaciones que vienen'],
  motivos_baja: ['por que se van los clientes', 'por que cancelan', 'motivos de las bajas', 'motivo principal de baja', 'razones de cancelacion', 'por que se fueron', 'por que perdi clientes', 'causas de las bajas', 'por que hay tantas bajas', 'de que se quejan los que cancelan'],
  retencion: ['cuantos clientes se quedan', 'retencion de clientes', 'cuanto duran los clientes', 'que porcentaje de clientes sigue', 'permanencia de los clientes', 'cuantos siguen despues de un ano'],
  regreso: ['a quien puedo recuperar', 'clientes por recuperar', 'ofertas de regreso', 'cuantos volvieron con la oferta', 'a quien le ofrezco volver', 'clientes que no han vuelto'],
  costo_pantalla: ['cuanto me cuesta una pantalla', 'costo por pantalla', 'costo por cuenta', 'a cuanto me sale cada pantalla', 'dolar promedio de las recargas', 'cuanto he gastado en recargas'],
  recargas: ['proyeccion de recargas', 'cuantos creditos necesito', 'cuantos packs debo comprar', 'cuando tengo que comprar creditos', 'cuanto necesito para las proximas recargas', 'me alcanzan los creditos'],
  gastos: ['gastos fijos', 'cuanto pago de gastos fijos', 'en que se me va la plata', 'gastos del negocio', 'cuanto necesito para cubrir los gastos', 'punto de equilibrio', 'cuanto pago de internet', 'cuanto pago de sueldos', 'gastos mensuales'],
  metas: ['como voy con la meta', 'meta del mes', 'cuanto falta para la meta', 'voy a cumplir la meta', 'voy bien con la meta', 'cuanto me falta para la meta', 'llego a la meta'],
  caja: ['me alcanza la caja', 'flujo de caja', 'saldo de caja', 'cuanta plata voy a tener en 90 dias', 'proyeccion de caja', 'cuanto tengo en caja'],
  ventas_equipos: ['cuantos equipos vendi', 'ventas de equipos', 'cuanto gane con los equipos', 'que equipo se vende mas', 'equipos en garantia', 'cuantos fire tv he vendido', 'garantias vigentes'],
  comparar: ['compara este mes con el mes pasado', 'comparar marzo con abril', 'como va este ano contra el ano pasado', 'vendi mas que el mes pasado', 'comparacion de ventas entre meses', 'crecimiento frente al ano anterior', 'voy mejor que el ano pasado', 'vendi menos que el mes pasado'],
  equipos: ['equipos disponibles', 'inventario de equipos', 'cuantos equipos quedan', 'cuantos equipos hay', 'hay fire tv disponibles', 'equipos en bodega', 'cuantos equipos tengo para vender', 'que equipos tengo en inventario', 'cuantos fire tv me quedan', 'stock de equipos', 'tengo fire tv'],
  planes: ['que planes hay', 'precio de los planes', 'cuanto cuesta el plan', 'lista de precios', 'cuanto vale el plan anual', 'tarifas', 'a como esta el plan', 'cuanto cuesta el semestral', 'valor de los planes', 'que precio tiene', 'cuanto cobro por el plan anual', 'cuanto se cobra por el plan'],
  guia_falla: ['que hago si sale error', 'como soluciono una falla', 'que significa el error', 'el cliente dice que se congela', 'se le congela la imagen', 'no tiene senal', 'pantalla negra', 'la aplicacion no abre', 'no tiene sonido', 'se le va el audio', 'no carga la aplicacion', 'la imagen se queda pegada', 'sale pantalla en negro', 'como arreglo', 'no le funciona', 'se le cae la senal', 'el control no funciona', 'esta fallando que hago', 'se le traba la imagen'],
  fallas_abiertas: ['fallas abiertas', 'fallas sin solucionar', 'que fallas hay', 'que cuentas estan fallando', 'reportes de soporte abiertos', 'fallas pendientes', 'que cuentas estan malas', 'hay fallas sin resolver', 'clientes con problemas', 'que danos hay', 'que problemas hay sin arreglar'],
};

// Cómo se ofrece cada una cuando la pregunta no quedó clara
const EJEMPLO_DE = {
  tareas: '¿Qué tengo que hacer hoy?', por_vencer: '¿Quién vence esta semana?', vencidas: '¿Quiénes están vencidos?', deudas: '¿Quién me debe?', libres: '¿Hay pantallas libres?', cuentas_padre: '¿Qué cuentas padre vencen?',
  finanzas: '¿Cuánto vendí este mes?', bajas: '¿Quién se fue este mes?', resumen: '¿Cuántos clientes tengo?', diagnostico: '¿Cómo va el negocio?', explicar: '¿Qué cambió frente al mes anterior?', mejores_clientes: '¿Cuáles son mis mejores clientes?',
  planes_vendidos: '¿Qué plan se vende más?', medios_pago: '¿Por dónde me pagan más?', mejor_mes: '¿Cuál fue mi mejor mes?', nuevos: '¿Cuántos clientes nuevos hubo?', por_cobrar: '¿Cuánto entra si todos renuevan?', motivos_baja: '¿Por qué se van los clientes?',
  retencion: '¿Cuántos clientes se quedan?', regreso: '¿A quién puedo recuperar?', costo_pantalla: '¿Cuánto me cuesta una pantalla?', recargas: '¿Cuántos créditos necesito?', gastos: '¿Cuáles son mis gastos fijos?', metas: '¿Cómo voy con la meta?', caja: '¿Me alcanza la caja?',
  ventas_equipos: '¿Cuántos equipos vendí?', comparar: 'Compara este mes con el mes pasado', equipos: '¿Qué equipos hay disponibles?', planes: '¿Qué planes hay?', guia_falla: '¿Qué hago si se congela?', fallas_abiertas: '¿Qué fallas hay abiertas?',
};

module.exports = { INTENCIONES, EJEMPLO_DE };
