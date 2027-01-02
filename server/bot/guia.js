// Cómo se hace cada cosa en la aplicación y qué significa cada término. Los
// nombres entre “comillas” son botones y campos reales: la prueba
// client/src/components/asistente/guia.test.js falla si uno cambia de nombre.
const { plano } = require('./texto');

const P = {
  dashboard: ['Dashboard', '/admin'], planificador: ['Planificador', '/admin/planificador'], clientes: ['Clientes', '/admin/clients'], pagos: ['Pagos', '/admin/payments'],
  planes: ['Planes', '/admin/plans'], fallas: ['Fallas y Soporte', '/admin/fallas'], padres: ['Cuentas Padre', '/admin/cuentas-padre'], equipos: ['Venta de Equipos', '/admin/ventas-dispositivos'],
  inventario: ['Inventario Equipos', '/admin/devices'], costo: ['Costo Pantalla', '/admin/costo-pantalla'], gastos: ['Gastos y Metas', '/admin/gastos-y-metas'], seguridad: ['Seguridad', '/admin/change-password'],
};
const ASIGNAR = ['En el Planificador toca la tarjeta “Sin asignar” y, en la pantalla que quieras, “Asignar Pantalla”.', 'En la sección del cliente toca “Asignar nuevo”, elige el cliente y escribe su nickname.', 'Pon la “Duración (meses)” y el “Inicio real”. El “Fin real” se calcula solo.', 'Toca “Guardar cambios”.'];

// Formas exactas: con la raíz sola, "la meta" parecería "meter" y "subieron", "subir"
const verbo = (raices, fin) => `(${raices})(${fin})`;
const CREAR = `(${verbo('agreg|registr|anot|apunt|carg', 'o|ar|a|amos|ue|arle|arlo')}|creo|crear|crea|ingresar|ingresa|ingreso (?:un|una|a)|meto|meter|pongo|poner|pone|hago|hacer|subo|subir)`;
const CAMBIAR = `(${verbo('cambi|edit|actualiz|modific', 'o|ar|a|amos|e|arle|arlo')}|corrijo|corregir|corrige|pongo|poner)`;
const QUITAR = '(borro|borrar|elimino|eliminar|quito|quitar|saco|sacar|cancelo|cancelar)';
// Traer la agenda del celular; también como orden (“importa mis contactos”)
const TRAER_CONTACTOS = /\b(import\w*|sincroni\w*|traer|traigo|trae|traeme|pas(?:o|ar|a)|integr\w*|conect\w*)\b.*\b(contactos?|agenda)\b/;
// Van en orden: la primera que encaje. Lo más específico, arriba.
const PASOS = [
  { es: /\b(deshac\w*|deshag\w*|revert\w*|revierto|me equivoque)\b/, titulo: 'Para deshacer un cambio del Planificador', pasos: ['Abre el Planificador.', 'Si fue lo último que hiciste, toca “Deshacer”.', 'Si fue antes, toca “Historial”, busca el cambio y deshazlo ahí.'], nota: 'Al deshacer una renovación también se borra su venta en Pagos.', en: ['planificador'] },
  { es: new RegExp(`\\b${CAMBIAR}\\b.*\\bmi (clave|contrasena)\\b`), titulo: 'Para cambiar tu contraseña de entrada', pasos: ['Abre Seguridad, al final del menú.', 'Escribe tu contraseña actual y la nueva, y guarda.'], en: ['seguridad'] },
  { es: /\b(clave|claves|contrasena|contrasenas|credenciales)\b/, titulo: 'Para cambiar la clave de una cuenta padre', pasos: ['En Cuentas Padre toca el lápiz de la cuenta.', 'Escribe la clave nueva y toca “Guardar cambios”.', 'Toca el megáfono de esa cuenta para avisarles a sus clientes por WhatsApp.'], nota: 'Hazlo en la página: aquí no escribas claves.', en: ['padres'] },
  { es: /\b(de baja|bajas?)\b/, titulo: 'Para dar de baja a un cliente', pasos: ['En el Planificador busca su pantalla y toca “Dar de baja”.', 'Elige el motivo y la fecha. Si devolvió el dispositivo, márcalo.', 'Confirma con “Dar de baja”. La pantalla queda libre para otro cliente.'], nota: 'Si te equivocas, lo deshaces desde “Historial”.', en: ['planificador'] },
  { es: /\bmetas?\b/, titulo: 'Para poner la meta del mes', pasos: ['Abre Gastos y Metas y busca la meta del mes.', 'Escribe cuánto en “¿Cuánto quieres vender?”.', 'Si quieres, pon también la de “Clientes nuevos”, “Renovaciones” y “Clientes recuperados”. Son opcionales.', 'Toca “Guardar meta”.'], nota: 'Después pregúntame "¿Cómo va la meta de renovaciones?".', en: ['gastos'] },
  { es: /\b(renuev\w*|renov\w*|extiend\w*|extend\w*)\b/, titulo: 'Para renovar a un cliente', pasos: ['En el Planificador toca la tarjeta “Vencidas” o “Próx. a vencer”.', 'En el cliente toca “Renovar”.', 'Revisa el plan, el precio, el “Medio de pago” y la “Fecha del pago”.', 'Toca “Renovar”. Se crea la venta en Pagos y se extiende el plan.'], nota: 'También puedes hacerlo desde la ficha del cliente. Si te equivocas, lo deshaces desde “Historial” y también se borra la venta.', en: ['planificador'] },
  { es: /\b(deudas?|debe|deben|fiad[oa])\b/, titulo: 'Para anotar o quitar una deuda', pasos: ['En el Planificador toca el lápiz de la pantalla del cliente.', 'En la sección del plan cambia “No debe” a “Sí, debe”.', 'Escribe el valor en pesos o en dólares y la fecha en “Debe desde”.', 'Toca “Guardar cambios”.'], nota: 'Cuando pague, vuelve a ponerlo en “No debe”. Si renueva, queda al día solo.', en: ['planificador'] },
  { es: /\bcortesias?\b/, titulo: 'Para marcar una pantalla como cortesía', pasos: ['En el Planificador toca el lápiz de la pantalla.', 'En la sección del plan activa “Cortesía”.', 'Toca “Guardar cambios”.'], nota: 'A una cortesía no se le cobra ni se le mandan recordatorios.', en: ['planificador'] },
  { es: /\bfallas?\b|\bproblemas?\b|\bdanos?\b/, titulo: 'Para registrar una falla', pasos: ['En Fallas y Soporte toca “Registrar falla”.', 'Elige si le pasa “A un cliente” o “A toda la cuenta”.', 'Elige qué pasó y cuándo empezó, y toca “Guardar”.'], nota: 'También me la puedes dictar: "Registra falla sin señal en la cuenta M1". Te pido confirmarla antes de guardar.', en: ['fallas'] },
  { es: /\bcaja\b|\bcuanta plata tengo\b/, titulo: 'Para registrar cuánto tienes en caja', pasos: ['Abre Gastos y Metas.', 'Escribe el valor en “¿Cuánto dinero tienes hoy para el negocio?”.', 'Toca “Guardar”.'], en: ['gastos'] },
  { es: /\bgastos?\b/, titulo: 'Para agregar un gasto fijo', pasos: ['En Gastos y Metas toca “Agregar”.', 'Escribe qué pagas, el valor, cada cuánto y el día de pago.', 'Toca “Guardar”.'], en: ['gastos'] },
  { es: /\b(recarg\w*|creditos?|packs?)\b/, titulo: 'Para registrar una recarga de créditos', pasos: ['En Costo Pantalla toca “Nueva Recarga”.', 'Escribe los créditos, la cantidad, la fecha y el costo.', 'Toca “Crear registro”.'], en: ['costo'] },
  { es: /\bcuentas? padres?\b|\bcuenta nueva\b|\bnueva cuenta\b/, titulo: 'Para agregar una cuenta padre', pasos: ['En Cuentas Padre toca “Nueva Cuenta”.', 'Llena el ID, el usuario, la contraseña, el crédito y las fechas.', 'Toca “Crear cuenta”.'], en: ['padres'] },
  { es: new RegExp(`\\b(asign\\w*|ubic\\w*|${CREAR})\\b.*\\b(pantallas?|perfil)\\b`), titulo: 'Para darle una pantalla a un cliente', pasos: ASIGNAR, nota: 'El cliente debe existir antes en Clientes.', en: ['planificador'] },
  { es: /\b(garantias?|vend\w* (un |una )?(equipo|fire ?tv|televisor|dispositivo)|ventas? de (un )?(equipos?|dispositivos?))\b/, titulo: 'Para registrar la venta de un equipo', pasos: ['En Venta de Equipos toca “Nueva Venta de Equipo”.', 'Elige el cliente y el tipo de dispositivo, y escribe el precio.', 'Toca “Crear venta de equipo”.'], nota: 'La garantía se calcula sola: dura un año desde la venta.', en: ['equipos'] },
  { es: /\b(equipos?|inventario|fire ?tv|dispositivos?)\b/, titulo: 'Para agregar un equipo al inventario', pasos: ['En Inventario Equipos toca “Nuevo Equipo”.', 'Llena sus datos y guarda. Si son varios iguales, pon la cantidad.'], en: ['inventario'] },
  { es: /\b(planes|plan|precios?|tarifas?)\b/, titulo: 'Para crear un plan o cambiar un precio', pasos: ['En Planes toca “Nuevo Plan”, o el lápiz del plan que quieras cambiar.', 'Escribe el precio, la duración en días y el número de pantallas.', 'Guarda.'], nota: 'El precio nuevo sale en los mensajes de renovación.', en: ['planes'] },
  { es: /\b(pagos?|ventas?|cobro|pago)\b/, titulo: 'Para registrar un pago', pasos: ['Si es una renovación, usa “Renovar” en el Planificador: guarda el pago y extiende el plan.', 'Para otro pago, en Pagos toca “Nueva Venta”.', 'Elige el nickname y llena la fecha, el precio, el medio, el “Tipo de Pago” y el “Tipo de Plan”.', 'Toca “Crear venta”.'], en: ['planificador', 'pagos'] },
  { es: new RegExp(`\\b${QUITAR}\\b.*\\bclient`), titulo: 'Para sacar a un cliente', pasos: ['Si dejó el servicio, no lo borres: en el Planificador toca “Dar de baja”.', 'Así queda el motivo guardado y la pantalla libre.'], en: ['planificador'] },
  { es: TRAER_CONTACTOS, titulo: 'Para traer los teléfonos de tu celular', pasos: ['En el iPhone abre la app Contactos y exporta la lista a un archivo.', 'En Clientes toca “Contactos del celular” y elige ese archivo.', 'Revisa la lista, marca los que reconozcas y toca Guardar.'], nota: 'Solo se guardan los teléfonos que marques. Yo no puedo leer tu agenda.', en: ['clientes'] },
  { es: new RegExp(`\\b${CAMBIAR}\\b.*\\b(client\\w*|telefono|celular|nombre|ciudad|datos)\\b`), titulo: 'Para cambiar los datos de un cliente', pasos: ['En Clientes busca al cliente y toca el lápiz.', 'Cambia lo que necesites y toca “Guardar cambios”.'], en: ['clientes'] },
  { es: new RegExp(`\\b${CREAR}\\b.*\\bclient|\\bclientes? nuevos?\\b`), titulo: 'Para agregar un cliente nuevo', pasos: ['En Clientes toca “Nuevo Cliente”.', 'Escribe el nombre, el país y el móvil, y toca “Crear cliente”. El ID se pone solo.', ...ASIGNAR, 'Registra lo que pagó en Pagos, con “Nueva Venta” y tipo de pago “Activación”.'], en: ['clientes', 'planificador', 'pagos'] },
  { es: /\b(export\w*|descarg\w*|excel)\b/, titulo: 'Para descargar una tabla en Excel', pasos: ['Abre la página que necesitas, como Planificador o Cuentas Padre.', 'Toca “Exportar Excel”.'], nota: 'También me puedes pedir una lista aquí: "los vencidos en Excel".', en: ['planificador', 'padres'] },
  { es: /\b(contactad\w*|tareas?|hech[oa]s?)\b/, titulo: 'Para marcar una tarea como hecha', pasos: ['En el Dashboard busca al cliente en Tareas de hoy.', 'Toca “Hecha”.'], nota: 'También me puedes decir: "ya llamé a Ana".', en: ['dashboard'] },
  { es: /\b(icono|acceso directo|instal\w*|pantalla de inicio)\b.*\b(chikids?tv|chikis?dtv|crm|esta (app|aplicacion|pagina)|la pagina|celular|iphone|inicio)\b(?!.*\b(fire|box|downloader|client\w*|televisor|tv stick)\b)/, titulo: 'Para tener ChikidsTV como una aplicación en el celular', pasos: ['En el iPhone abre ChikidsTV en Safari o Chrome y toca el botón de compartir.', 'Elige "Agregar a inicio" y toca "Agregar".', 'En Android abre el menú de Chrome y elige "Agregar a la pantalla principal".', 'Ábrela desde el ícono e inicia sesión una vez.'], en: ['dashboard'] },
  { es: /\brecordatorios?\b(?!.*\b(cobr\w*|client\w*|pagos?)\b)/, titulo: 'Para poner un recordatorio', pasos: ['Dímelo aquí con el día y, si quieres, la hora: "recuérdame llamar a Ana mañana a las 3".', 'Toca “Confirmar”.'], nota: 'El aviso sale dentro de la aplicación. Si está cerrada, lo ves al abrirla.', en: ['dashboard'] },
  { es: /\bcobr\w*\b|\brecord\w*\b/, titulo: 'Para cobrarle a un cliente', pasos: ['En el Dashboard, en Tareas de hoy, toca “Cobrar” o “Recordar”.', 'Revisa el mensaje y toca “Enviar por WhatsApp”.'], nota: 'También te lo preparo aquí: "Redacta el mensaje para Ana".', en: ['dashboard'] },
];

const TERMINOS = [
  [/\b(grafic[oa] de )?cascada\b/, 'La cascada muestra cómo se pasa de un número a otro. La de clientes empieza con los que tenías, suma los que llegaron y volvieron, resta los que se fueron y termina en los que tienes.', 'retencion', ['¿Con cuántos clientes empecé el mes?']],
  [/\b(calendario|mapa) de calor\b/, 'El calendario de calor pinta cada día según cuánto pasó: más oscuro es más. Sirve para ver qué días se juntan los vencimientos, los pagos o las fallas.', 'pagos', ['¿Qué días vencen más planes?']],
  [/\btasa de renovacion(es)?\b/, 'La tasa de renovación (Renewal Rate) es qué parte de los planes que vencieron se volvió a pagar. Cuento quien pagó a tiempo y quien pagó hasta 60 días después.', 'retencion', ['¿Cuál es la tasa de renovación?']],
  [/\btasa de recuperacion\b/, 'La tasa de recuperación (Recovery Rate) mira solo a los que se pasaron de la fecha: cuántos de ellos pagaron después de vencer.', 'retencion', ['¿Cuál es la tasa de recuperación?']],
  [/\barpu\b/, 'El ARPU es cuánto te paga en promedio un cliente por cada mes que está contigo. Un anual se reparte entre sus meses.', 'retencion', ['¿Cuál es mi ARPU?']],
  [/\bdinero perdido por cancelaciones\b/, 'El ingreso perdido (Revenue Lost) es lo que dejó de entrar cada mes por los clientes que se fueron. Es un estimado con el último pago de cada uno.', 'bajas', ['¿Cuánta plata perdí por las cancelaciones?']],
  [/\bdistribucion de (dispositivos|equipos)\b/, 'La distribución de dispositivos dice en qué equipo ven el servicio tus clientes: Fire TV, TV Box, ONN y otros.', 'retencion', ['¿Qué equipos usan mis clientes?']],
  [/\bembudo\b/, 'El embudo de renovaciones muestra cuántos clientes activaron y cuántos llegaron a la 1.ª, la 2.ª y la 3.ª renovación. Sirve para saber en cuál se pierden y escribirles antes.', 'retencion', ['¿En qué renovación se pierden?']],
  [/\bfactor(es)?\b|\binfluenciador(es)?\b/, 'Un factor es un dato que puede ir junto con que un cliente se vaya: su plan, su equipo, si paga tarde, si tuvo fallas. Comparo cuántos se van en cada grupo contra el promedio. Que vayan juntos no prueba que sea la causa.', 'retencion', ['¿Quiénes se van más?']],
  [/\barbol\b|\bdescomposicion\b/, 'El árbol parte un total en pedazos: primero por un dato, como el plan o el país, y luego cada pedazo por otro. Hay uno del ingreso, para ver qué lo hizo cambiar, y uno de bajas y de fallas, que llega hasta cada cliente.', 'finanzas', ['¿Por qué cambió el ingreso?', '¿Por qué cambió el ingreso por país?']],
  [/\bclientes? recuperados?\b/, 'Un cliente recuperado es alguien que se había dado de baja y volvió a pagar.', 'bajas', ['¿Cuántos clientes recuperé este año?', '¿Funcionan las ofertas de regreso?']],
  [/\bclientes? (en riesgo|que podrian irse)\b|\briesgo de (irse|abandonar)\b/, 'Un cliente en riesgo es alguien con señales de que podría irse: venció, suele pagar tarde, debe, tuvo fallas, ya se había ido o es nuevo. Es una lista por reglas, no una predicción.', 'retencion', ['¿Quiénes podrían irse?']],
  [/\bestados? de (resultados?|perdidas|ganancias)\b|\bp ?y ?g\b/, 'El estado de resultados muestra si un período dejó ganancia o pérdida: ingresos, menos costos, menos gastos.', 'finanzas', ['Estado de resultados']],
  [/\bbalance( general)?\b/, 'El balance general es la foto de un día: lo que tienes (activos), lo que debes (pasivos) y la diferencia, que es tu patrimonio.', 'finanzas', ['Balance general']],
  [/\bflujo de (caja|efectivo)\b/, 'El flujo de caja es el dinero que entra y sale, y cuándo. Un negocio puede dar ganancia y quedarse sin caja si le pagan tarde.', 'gastos', ['¿Me alcanza la caja?', 'Escenarios de caja']],
  [/\b(utilidad|ganancia|margen) net[oa]\b|\bneto\b/, 'Lo neto es lo que queda después de todo: recargas, equipos y también los gastos fijos. Lo bruto todavía no descuenta los gastos fijos.', 'gastos', ['Indicadores financieros', '¿Cuánto me queda después de los gastos fijos?']],
  [/\b(utilidad|ganancia) bruta\b/, 'La ganancia bruta es lo que queda de las ventas después de pagar recargas, 4x1000 y equipos, antes de los gastos fijos.', 'finanzas', ['Estado de resultados']],
  [/\bliquidez\b/, 'La liquidez es si tienes dinero a la mano para pagar lo que viene. Se puede ver con los meses de gastos que aguantaría tu caja.', 'gastos', ['Indicadores financieros']],
  [/\bcapital de trabajo\b/, 'El capital de trabajo es el dinero que necesitas para operar mientras te pagan: caja y cartera, menos lo que debes pronto.', 'gastos', ['Balance general']],
  [/\bcartera\b/, 'La cartera es el dinero que te deben tus clientes. Es tuya, pero no la puedes gastar hasta cobrarla.', 'planificador', ['¿Quién me debe?']],
  [/\b(activos?|pasivos?|patrimonio)\b(?!.*\bclientes?\b)/, 'Los activos son lo que tienes, los pasivos lo que debes, y el patrimonio es la diferencia: lo que de verdad es tuyo.', 'finanzas', ['Balance general']],
  [/\bcausacion\b|\bdevengo\b|\bdevengad[oa]\b/, 'Por causación se cuenta cada venta en los meses en que se presta el servicio; por caja, cuando entra el dinero. Aquí los ingresos van por caja.', 'finanzas', ['¿Cuánto me pagaron por adelantado?']],
  [/\bdepreciacion\b/, 'La depreciación reparte el costo de un bien, como un computador, en los años que dura. La aplicación no la calcula: eso lo lleva tu contador.', 'finanzas'],
  [/\b(costos?\b.*\bgastos?|gastos?\b.*\bcostos?)\b/, 'El costo es lo que pagas para poder vender, como recargas y equipos. El gasto es lo que pagas aunque no vendas, como internet o sueldos.', 'gastos', ['¿En qué se me van los costos?', '¿Cuáles son mis gastos fijos?']],
  [/\b(roi|retorno( de (la )?inversion)?)\b/, 'El retorno (ROI) es cuánto ganas por cada peso que pones. Con 0,60, por cada $1.000 gastados te quedan $600 de ganancia.', 'finanzas', ['¿Cuánto gano por cada peso?']],
  [/\b(mrr|ingresos? recurrentes?|recurrente)\b/, 'El ingreso recurrente (MRR) es lo que te deja cada mes la venta de licencias, con cada plan repartido en sus meses. Un anual de $120.000 no cuenta completo en el mes en que lo pagan.', 'finanzas', ['¿Cuál es mi ingreso recurrente?']],
  [/\barr\b/, 'El ARR es el ingreso recurrente del último mes, hasta hoy, multiplicado por 12: lo que entraría en un año si se mantiene el ritmo.', 'finanzas', ['¿Cuál es mi ingreso recurrente?']],
  [/\b(ltv|valor de(l| un| cada) cliente)\b/, 'El valor de un cliente (LTV) es cuánto ha pagado en promedio cada cliente durante toda su relación contigo. Es ingreso, no ganancia.', 'finanzas', ['¿Cuánto vale un cliente?']],
  [/\bebitda\b/, 'La ganancia (EBITDA) es lo que queda de los ingresos después de pagar recargas, 4x1000 y equipos. No descuenta los gastos fijos, que están en Gastos y Metas.', 'finanzas', ['Estado de resultados']],
  [/\bregla (del|de los) 40\b/, 'La regla del 40 mide la salud de un negocio de suscripción: suma cuánto crecen los ingresos en un año y qué margen dejan. Lo sano es 40 o más.', 'finanzas', ['Regla del 40']],
  [/\b(churn|abandono)\b/, 'El abandono (churn) es qué parte de tus clientes deja de renovar cada mes. Lo sano es menos de 5%.', 'retencion', ['¿Cuántos clientes se van cada mes?']],
  [/\bticket( promedio)?\b/, 'El ticket promedio es cuánto vale en promedio cada pago: lo que entró dividido entre los pagos que hubo.', 'pagos', ['¿Cuál es el ticket promedio?']],
  [/\b(4 ?x ?1000|cuatro por mil)\b/, 'El 4x1000 es el impuesto que cobra el banco: $4 por cada $1.000 que mueves. La aplicación lo suma al costo de las recargas.', 'costo'],
  [/\bpermanencia\b/, 'La permanencia es cuántos meses estuvo un cliente, desde su primera activación hasta su baja.', 'bajas', ['¿Cuánto duran los que se van?']],
  [/\b(clientes?|tipos?) (individual(es)?|familiar(es)?|final(es)?)\b|\b(individual|familiar|final) (y|e|o) (individual|familiar|final)\b|\btipos? de clientes?\b/, 'Cliente individual, familiar y final son lo mismo: quien compra para usarlo él o su familia. En la aplicación siempre aparece como “Final”. El revendedor es aparte: compra para vender.', 'clientes', ['¿Cuántos clientes finales tengo?', '¿Cuántos revendedores tengo?']],
  [/\bcuentas? padres?\b/, 'Una cuenta padre es la cuenta que le compras al proveedor. Cada una tiene varias pantallas, que repartes entre tus clientes. Si vence, se quedan sin servicio todos los que están en ella.', 'padres', ['¿Qué cuentas padre vencen?', '¿Cómo agrego una cuenta padre?']],
  [/\bcortesias?\b/, 'Una cortesía es una pantalla que regalas: el cliente tiene servicio, pero no se le cobra ni se le mandan recordatorios.', 'planificador', ['¿Quiénes tienen cortesía?', '¿Cómo marco una cortesía?']],
  [/\bnicknames?\b/, 'El nickname es el nombre corto con el que identificas la pantalla de un cliente. Si tiene varias pantallas, cada una tiene el suyo.', 'planificador'],
  [/\bpantallas?\b/, 'Una pantalla es un cupo dentro de una cuenta padre: un cliente viendo en un equipo. Por ejemplo, M1-2 es la pantalla 2 de la cuenta M1. Está libre cuando no tiene cliente.', 'planificador', ['¿Hay pantallas libres?']],
  [/\bactivacion(es)?\b|\brenovacion(es)?\b/, 'Una activación es el primer pago de una pantalla, cuando empieza el servicio. Una renovación es cada pago siguiente para seguir con él.', 'pagos', ['¿Cuántas renovaciones hubo este mes?']],
  [/\bbajas?\b/, 'Una baja es un cliente que dejó el servicio. Se guarda con su motivo y la pantalla queda libre.', 'bajas', ['¿Por qué se van los clientes?']],
  [/\bretencion\b/, 'La retención dice cuántos de los clientes que activaste siguen contigo con el paso de los meses.', 'retencion', ['¿Cuántos clientes se quedan?']],
  [/\b(creditos?|packs?)\b/, 'Los créditos son lo que le compras al proveedor para recargar las cuentas padre. Vienen en packs de 100.', 'costo', ['¿Cuántos créditos necesito?']],
  [/\btrm\b/, 'La TRM es el valor oficial del dólar en pesos para cada día. Se usa para pasar a pesos lo que pagas o recibes en dólares.', 'costo'],
  [/\bpunto de equilibrio\b/, 'El punto de equilibrio es cuánto tienes que vender en el mes para cubrir tus gastos. Por debajo de eso, pierdes.', 'gastos', ['¿Cuáles son mis gastos fijos?']],
  [/\bmargen\b/, 'El margen es la parte de cada venta que te queda después de los costos. Con 60% de margen, de $10.000 te quedan $6.000.', 'finanzas', ['¿Cuánto gané este mes?']],
  [/\bocupacion\b/, 'La ocupación es qué parte de tus pantallas tiene cliente. Con 90%, una de cada diez está sin vender.', 'planificador', ['¿Hay pantallas libres?']],
  [/\bplanificador\b/, 'El Planificador es donde ves todas las pantallas: qué cliente tiene cada una, cuándo vence y cuánto debe. Desde ahí se renueva, se asigna y se da de baja.', 'planificador'],
];
Object.assign(P, { bajas: ['Bajas', '/admin/bajas'], retencion: ['Análisis Retención', '/admin/retencion'], finanzas: ['Análisis Financiero', '/admin/analisis-financiero'] });

const PREGUNTA_COMO = new RegExp(`^(y |oye )?(como|donde|que pasos|pasos para|que hago para)\\b(?!.*\\bmas\\b).*\\b(${CREAR}|${CAMBIAR}|${QUITAR}|renuev\\w*|renov\\w*|marc(?:o|ar|a)|asign\\w*|vendo|vender|registra|export\\w*|descarg\\w*|deshac\\w*|deshag\\w*|cobr[ao]\\w*|dar|doy|recarg\\w*|imprim\\w*)\\b`);
const PREGUNTA_QUE_ES = /^(y )?que (es|son|significa|quiere decir)\b|\bdiferencia (hay )?entre\b/;
const enlazar = (claves) => claves.map(k => ({ texto: `Abrir ${P[k][0]}`, a: P[k][1] }));

// null: no es una pregunta de cómo usar la aplicación
function guia(texto) {
  const t = plano(texto).replace(/[¿?¡!.,;:]/g, '').trim();
  if (PREGUNTA_QUE_ES.test(t)) {
    const x = TERMINOS.find(([re]) => re.test(t));
    if (x) return { texto: x[1], enlaces: enlazar([x[2]]), sugerencias: x[3] };
    return /^(y )?que (significa|quiere decir)\b|^(y )?que (es|son) (un|una|unos|unas)\b/.test(t) ? { sinGuia: true } : null;
  }
  if (!PREGUNTA_COMO.test(t) && !TRAER_CONTACTOS.test(t)) return null;
  const g = PASOS.find(x => x.es.test(t));
  return g ? { texto: `${g.titulo}:`, pasos: g.pasos, nota: g.nota, enlaces: enlazar(g.en) } : { sinGuia: true };
}

module.exports = { guia, PASOS, TERMINOS };
