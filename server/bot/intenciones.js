// Lo que el asistente sabe CONSULTAR y cómo se lo puede pedir el equipo. Con
// estas frases aprende el motor (cerebro.js): para que entienda una pregunta
// nueva, basta agregarla aquí. Sin nombres de clientes ni datos reales.
//
// Las acciones que escriben NO están aquí a propósito: solo se activan con un
// verbo explícito (acciones.js), nunca porque el motor crea haberlo entendido.
const INTENCIONES = {
  saludo: ['hola', 'buenos dias', 'buenas tardes', 'buenas noches', 'que tal'],
  gracias: ['gracias', 'muchas gracias', 'perfecto gracias', 'listo gracias'],
  ayuda: ['ayuda', 'que puedes hacer', 'que sabes hacer', 'como funcionas', 'para que sirves', 'opciones', 'que te puedo preguntar'],
  tareas: [
    'que tengo que hacer hoy', 'tareas de hoy', 'tareas pendientes', 'que hay pendiente', 'a quien tengo que llamar',
    'a quien debo escribir hoy', 'por donde empiezo', 'lista de tareas', 'a quien contacto hoy', 'a quien le cobro hoy',
  ],
  por_vencer: [
    'quien vence hoy', 'quienes vencen esta semana', 'que clientes vencen en 3 dias', 'vencimientos de manana', 'proximos vencimientos',
    'clientes por vencer', 'pantallas por vencer', 'a quien se le acaba el plan', 'proximas renovaciones', 'quien vence manana',
    'quienes renuevan esta semana',
  ],
  vencidas: ['los vencidos', 'clientes vencidos', 'pantallas vencidas', 'quien esta vencido', 'quienes ya vencieron', 'cuantas pantallas vencidas hay', 'quien no ha renovado', 'clientes que no han pagado'],
  deudas: ['quien me debe', 'quienes deben plata', 'clientes con deuda', 'cuanto me deben', 'cartera pendiente', 'deudas', 'deudores', 'saldos pendientes', 'quien debe dinero'],
  libres: ['pantallas libres', 'cuantas pantallas libres hay', 'hay cupo', 'cupos disponibles', 'donde puedo ubicar un cliente nuevo', 'que cuentas tienen espacio', 'pantallas disponibles', 'ocupacion'],
  cuentas_padre: ['cuentas padre por vencer', 'que cuentas padre se vencen', 'cuentas padre vencidas', 'que cuentas debo recargar', 'recargas pendientes', 'estado de las cuentas padre'],
  cliente: ['busca al cliente', 'buscar cliente', 'ficha del cliente', 'informacion del cliente', 'datos del cliente', 'como esta el cliente', 'cuando vence el cliente', 'cuanto debe el cliente', 'cuando pago el cliente', 'muestrame al cliente'],
  finanzas: [
    'cuanto vendi este mes', 'ingresos del mes', 'cuanto gane este mes', 'ganancia del mes', 'ventas del mes pasado', 'cuanto entro este mes',
    'como van las ventas', 'como va el negocio', 'costos del mes', 'utilidad del mes', 'cuanto facture',
  ],
  bajas: ['cuantas bajas hubo este mes', 'bajas del mes', 'quien cancelo', 'clientes que se fueron', 'cancelaciones del mes pasado', 'quien se dio de baja'],
  resumen: ['cuantos clientes tengo', 'clientes activos', 'resumen del dia', 'resumen general', 'cuantas pantallas activas hay', 'como estamos hoy'],
  retencion: ['cuantos clientes se quedan', 'retencion de clientes', 'cuanto duran los clientes', 'que porcentaje de clientes sigue', 'permanencia de los clientes', 'cuantos siguen despues de un ano'],
  regreso: ['a quien puedo recuperar', 'clientes por recuperar', 'ofertas de regreso', 'cuantos volvieron con la oferta', 'a quien le ofrezco volver', 'clientes que no han vuelto'],
  costo_pantalla: ['cuanto me cuesta una pantalla', 'costo por pantalla', 'costo por cuenta', 'a cuanto me sale cada pantalla', 'dolar promedio de las recargas', 'cuanto he gastado en recargas'],
  recargas: ['proyeccion de recargas', 'cuantos creditos necesito', 'cuantos packs debo comprar', 'cuando tengo que comprar creditos', 'cuanto necesito para las proximas recargas', 'me alcanzan los creditos'],
  gastos: ['gastos fijos', 'cuanto pago de gastos fijos', 'en que se me va la plata', 'gastos del negocio', 'cuanto necesito para cubrir los gastos', 'punto de equilibrio'],
  metas: ['como voy con la meta', 'meta del mes', 'cuanto falta para la meta', 'voy a cumplir la meta', 'cuantas activaciones llevo'],
  caja: ['me alcanza la caja', 'flujo de caja', 'saldo de caja', 'cuanta plata voy a tener en 90 dias', 'proyeccion de caja', 'cuanto tengo en caja'],
  ventas_equipos: ['cuantos equipos vendi', 'ventas de equipos', 'cuanto gane con los equipos', 'que equipo se vende mas', 'equipos en garantia', 'cuantos fire tv he vendido', 'garantias vigentes'],
  comparar: ['compara este mes con el mes pasado', 'comparar marzo con abril', 'como va este ano contra el ano pasado', 'vendi mas que el mes pasado', 'comparacion de ventas entre meses', 'crecimiento frente al ano anterior'],
  equipos: ['equipos disponibles', 'inventario de equipos', 'cuantos equipos quedan', 'hay fire tv disponibles', 'equipos en bodega', 'cuantos equipos tengo para vender'],
  planes: ['que planes hay', 'precio de los planes', 'cuanto cuesta el plan', 'lista de precios', 'cuanto vale el plan anual', 'tarifas'],
  guia_falla: ['que hago si sale error', 'como soluciono una falla', 'que significa el error', 'el cliente dice que se congela', 'se le congela la imagen', 'no tiene senal', 'pantalla negra', 'la aplicacion no abre', 'no tiene sonido'],
  fallas_abiertas: ['fallas abiertas', 'fallas sin solucionar', 'que fallas hay', 'que cuentas estan fallando', 'reportes de soporte abiertos', 'fallas pendientes'],
};

module.exports = { INTENCIONES };
