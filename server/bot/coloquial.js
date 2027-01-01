// Expresiones de todos los días → las palabras que ya entienden las reglas y el
// motor. Se aplica una vez, después de corregir lo escrito (lenguaje.js), así una
// expresión nueva sirve en todo Chiki. Solo frases completas, nunca una palabra
// suelta: podría ser el apellido de alguien o lo que cuenta un cliente.
const QUIEN = '(quien|quienes|que clientes|cuales clientes|cuantos|cuantos clientes)';
const PLAN = '(?:plan )?(mensual|trimestral|semestral|anual)';
const re = (t) => new RegExp(t.replace(/QUIEN/g, QUIEN).replace(/PLAN/g, PLAN), 'g');
const FRASES = [
  // "con respecto del año pasado", "en comparación con ayer", "frente al mes pasado"
  [re('\\b(?:(?:con |en )?(?:respecto|comparacion)|(?:con|en) relacion|frente) (?:al|del|con el|a el)\\b'), 'contra el'],
  [re('\\b(?:(?:con |en )?(?:respecto|comparacion)|(?:con|en) relacion) (?:a|de|con)\\b'), 'contra'],
  [re('\\bcuantas? clientes\\b'), 'cuantos clientes'], [re('\\bclientes nueva\\b'), 'clientes nuevos'], // "cuánta gente", ya corregida
  [re('^(?:y )?(?:hay|habra|tengo) (?:alguien|algun cliente|alguno|clientes) que\\b'), 'quien'],
  [re('\\b(?:se )?(?:venza|venzan|venceria|vencera|venceran)\\b'), 'vence'],
  [re('\\bquien(es)? (?:se )?(?:vencen?|sale|se acaba) (?:de )?primero\\b'), 'proximos vencimientos'],
  [re('\\bfaltan? (?:muchos |varios |algunos |alguien )?por (?:renovar|pagar)\\b'), 'quien no ha renovado'],
  [re('\\b(?:quien|quienes) (?:lleva|llevan|tiene|tienen) mas (?:dias|tiempo) (vencid[oa]s?|atrasad[oa]s?)\\b'), 'quienes estan $1'],
  [re('\\b(?:cuando )?(?:se )?(?:me )?vence lo mio\\b'), 'cuando se me vence'],
  [re('\\bQUIEN (?:cumple|cumplen) (?:el |su |los )?(?:mes|plan|dias|tiempo)\\b'), '$1 vencen'],
  [re('\\b(?:sin servicio|cortad[oa]s?|suspendid[oa]s?) por (?:falta de |no )(?:pago|pagar|renovar)\\b'), 'vencidos'],
  // Deudas
  [re('\\b(?:quien(?:es)? tienen? |cual es |de quien es )?(?:la |las )?(?:deudas?|saldos?) mas (?:alt[oa]s?|grandes?|car[oa]s?|fuertes?|pesad[oa]s?)\\b'), 'quien me debe mas'],
  [re('\\b(?:quien(?:es)? tienen? |cual es )?(?:la |las )?(?:mayor(?:es)?) deudas?\\b'), 'quien me debe mas'],
  [re('\\b(?:clientes que |los que |quienes )(?:me |nos )?(?:quedaron debiendo|deben|estan debiendo)(?=[?.! ]*$)'), 'clientes que me deben'],
  [re('\\ba quien(?:es)? (?:le |les )?(?:fie|fiamos|he fiado|preste|le preste)\\b'), 'quien me debe'],
  [re('\\bQUIEN (?:me |nos )(?:quedo|quedaron|sigue|siguen|anda|andan) debiendo(?: (?:plata|dinero|algo))?\\b'), '$1 me debe'],
  [re('\\bQUIEN no (?:me |nos )?(?:ha|han) (?:cancelado|pagado|abonado) (?:lo que (?:me )?deben?|la deuda|la plata)\\b'), '$1 me debe'],
  [re('\\b(?:tengo|hay|queda|falta) (?:mucha |alguna |la )?(?:plata|dinero) (?:por|para|que) (?:recoger|cobrar|recibir)\\b'), 'cuanto me deben'],
  [re('\\bcuanto (?:suman?|son|valen|es el total de) (?:todas )?(?:las |mis )?deudas\\b'), 'cuanto me deben'],
  [re('\\bQUIEN (?:me |se )?(?:esta|estan|anda|andan|quedo|quedaron) (?:muy )?(?:colgad[oa]s?|embolatad[oa]s?|enredad[oa]s?|quedad[oa]s?|mal) (?:con|en) (?:el pago|los pagos|la plata|la cuota|la deuda)\\b'), '$1 me debe'],
  [re('\\bQUIEN (?:todavia |aun |ya )?me (?:tienen?|guardan?) (?:la |mi |una )?plata\\b'), '$1 me debe'],
  [re('\\bQUIEN (?:todavia |aun )?(?:esta|estan|anda|andan) debiendo(?:me)?\\b'), '$1 me debe'],
  [re('^(?:y )?(?:ya )?(?:me |nos )?(?:pagaron|han pagado) todos(?=[?.! ]*$)'), 'quien no ha renovado'],
  // Pagos
  [re('\\bQUIEN (?:ya )?(?:me |nos )?(?:consigno|consignaron|transfirio|transfirieron|deposito|depositaron|giro|giraron|abono|abonaron)\\b'), '$1 pago'],
  [re('\\bQUIEN (?:ya )?(?:me |nos )?(?:mando|mandaron|envio|enviaron|hizo|hicieron|paso|pasaron) (?:el |la |un |una )?(?:pago|consignacion|transferencia|plata|giro|deposito)\\b'), '$1 pago'],
  // Vencimientos
  [re('\\bse (?:le|les|me) (?:cumple|corta|cumplen|cortan) (?:el |la )?(?:servicio|plan|mes|suscripcion)\\b'), 'vencen'],
  [re('\\bQUIEN (?:todavia |aun )?(?:siguen?|estan?|quedaron) sin (?:pagar|renovar)\\b'), '$1 no han renovado'],
  [re('\\bhasta cuando (?:tiene|va|le dura|le llega|esta pag[oa])\\b(?: (?:el |su )?(?:servicio|plan))?'), 'cuando vence'],
  // Ventas y dinero
  [re('\\b(?:que fue |cual es |cual fue )?lo ultimo que (?:vendi|vendimos|se vendio)\\b'), 'cual fue la ultima venta'],
  [re('\\bcuantas ventas (?:hice|hicimos|he hecho|llevo|hubo|tuve)\\b'), 'cuantos pagos hubo'],
  [re('\\bcuanto (?:tengo|hay|falta|queda) por (?:recibir|entrar|cobrar)\\b'), 'cuanto espero recibir'],
  [re('\\bcuanto (?:llevo|llevamos|voy|vamos)(?= (?:este mes|hoy|esta semana|este ano|en el mes|en lo que va|hasta ahora|hasta hoy)\\b)'), 'cuanto he vendido'],
  [re('\\b(?:como|con cuanto|en cuanto) (?:cerre|cerramos|cerro|termine|terminamos|quede|quedamos) (?:en )?(?=el|la|este|esta|[a-z]+$)'), 'cuanto vendi '],
  [re('\\bcuant[oa](?: plata)? (?:me |nos )?(?:gano|ganamos|queda|quedo) (?:realmente|de verdad|en realidad|en limpio|ya limpio)\\b'), 'cuanto queda despues de gastos'],
  [re('\\bcuant[oa](?: plata)? (?:me |nos )?(?:vendo|gano|entra|ingresa|facturo|hago|recibo) (?:diario|a diario|diariamente|cada dia|por dia)\\b'), 'cuanto vendo al dia'],
  [re('\\b(?:me |nos )?(?:entro|entraron|llego|llegaron|cayo|cayeron) (?:algun|algunos|un) pagos?\\b'), 'que pagos entraron'],
  [re('\\b(?:que tanto|cuanto llevo|cuanto he) (?:he |hemos |llevo )?(?:vendido|facturado|hecho)\\b'), 'cuanto he vendido'],
  [re('\\bcomo (?:me|nos) fue (?=en (?!que)|el mes|la semana|ayer|hoy|esta semana|este mes)'), 'cuanto vendi '],
  [re('\\bcuant[oa](?: plata)? (?:me |nos )?(?:vendo|gano|entra|ingresa|facturo|hago|recibo) (?:(en|al) (?:un |el )?(?:mes|dia|semana) )?(?:mas o menos|normalmente|por lo general|generalmente|aproximadamente|aprox)\\b'), 'cuanto vendo en promedio'],
  [re('\\b(?:alcanza|alcanzar|alcanzara|alcance) (?:me )?(?:la plata |el saldo |lo que tengo )?(?:para|pa) (?:recargar|(?:la|las|hacer las|la proxima|las proximas) recargas?|pagarle? al proveedor|comprar (?:los )?creditos)\\b'), 'alcanza la caja'],
  [re('\\bcuant[oa](?: plata| dinero)? (?:me |nos )?(?:ha|han) (?:entrado|ingresado|llegado|caido)\\b'), 'cuanto entro'],
  [re('\\bcuant[oa](?: plata| dinero)? (?:suelo|solemos|acostumbro a) (?:vender|ganar|facturar|hacer)\\b'), 'cuanto vendo en promedio'],
  [re('\\bque (?:tanta )?ganancias? (?:llevo|llevamos|tengo|he hecho|voy|hay)\\b'), 'cuanta ganancia llevo este mes'],
  [re('\\bpor que (?:no )?(?:he |hemos |estoy |estamos )?(?:vendido|vendi|vendiendo|vendo|gane|ganado|gano|ganando)(?: casi| tan| muy| poco| poquito| poquitico| nada| menos| mal)*(?=[?.! ]*$|\\b)'), 'por que vendi menos'],
  [re('\\bcuando (?:fue )?(?:que |cuando )?(mas|menos) (?:vendi|gane|vendimos|facture)\\b|\\bcuando (?:vendi|gane|vendimos|facture) (mas|menos)\\b'), 'en que mes vendi $1$2'],
  [re('\\b(?:me |nos )?alcanza(?: la plata| el dinero)? (?:para|pa) (?:pagar|cubrir|lo que|todo|los pagos|los gastos)\\b.*'), 'me alcanza la caja'],
  [re('\\bcuant[oa](?: plata| dinero)? (?:tengo|hay|tenemos|me queda) (?:guardad[oa]|ahorrad[oa]|en el banco|en efectivo|disponible|a la mano)\\b'), 'cuanta plata tengo en caja'],
  // Recargas
  [re('\\bcuanto (?:llevo|he|hemos|llevamos) (?:gastad[oa]|gastando|invertid[oa]|pagad[oa]|metid[oa]) (?:en|de) (?:creditos|recargas|packs)\\b'), 'cuanto gaste en recargas'],
  [re('\\b(que|cuales|cual) cuentas? (?:padre )?(?:me |nos )?(?:toca|tocan|hay que|debo|tengo que) (?:recargar|pagar|renovar)\\b'), '$1 cuentas padre se vencen'],
  [re('\\bcuando (?:me |nos |le )?(?:toca|tocaria|debo|tengo que|hay que|va a tocar) (?:volver a )?(?:recargar|comprar creditos|hacer (?:la |otra |una )?recarga)\\b(?!.*\\b(?:cuenta|m\\d))'), 'cuando tengo que comprar creditos'],
  [re('\\ba (?:como|cuanto) (?:me |nos )?(?:sale|salen|esta saliendo|estan saliendo|queda|resulta) (?:la|cada|una) (pantalla|cuenta)\\b'), 'cuanto me cuesta una $1'],
  [re('\\bcuanto (?:me |nos )(?:vale|sale|esta costando|esta saliendo) (?:la|cada|una) (pantalla|cuenta)\\b'), 'cuanto me cuesta una $1'],
  // Pantallas libres
  [re('\\b(?:a )?donde (?:puedo |podria |le |lo |la )?(?:meto|pongo|ubico|acomodo|coloco|cabe|meter|poner|ubicar|acomodar|colocar|meterl[oa]|ubicarl[oa]) (?:a )?(?:un |una |otro |otra |mas |al |este |esta )?(?:clientes?|persona)(?: nuev[oa]| mas)?\\b'), 'en que cuenta cabe otro cliente'],
  [re('\\b(que|cual|cuales) cuentas? (?:tienen?|le queda|les queda|quedan? con|estan? con|hay con) (?:todavia |aun |algun |algunos )?(?:puestos?|cupos?|espacios?|campos?|lugar|lugares|huecos?|sitio)\\b(?: libres?| disponibles?)?'), 'que cuentas tienen espacio'],
  [re('\\b(?:tengo|hay|me quedan?|quedan?) (?:algun |algunos |mas )?(?:huecos?|puestos?)\\b(?: libres?| disponibles?)?'), 'hay cupo'],
  [re('\\b(?:puedo |podria |puede )?(?:poner|meter|ubicar|acomodar|agregar) (?:a )?(?:otra persona|otro cliente|alguien(?: mas| nuevo)?|uno mas|una persona(?: mas)?)\\b'), 'cabe otro cliente'],
  [re('\\bpantallas (?:estan |tengo |hay |quedan )?(?:sol[oa]s|sin nadie|sin gente|sin duenos?|quietas|paradas)\\b'), 'pantallas libres hay'],
  [re('\\bpantallas (?:tengo |hay |llevo |estan )?(?:vendidas|en servicio|trabajando|funcionando|alquiladas)\\b'), 'pantallas activas hay'],
  // Clientes
  [re('\\b(?:que tantos|como cuantos|cuantos) clientes (?:llevo|llevamos|tenemos ya|completo|sumo)\\b(?! nuev)'), 'cuantos clientes tengo'],
  [re('^.*\\bprimer (?:cliente|comprador)\\b.*$'), 'cual es mi cliente mas antiguo'],
  [re('\\bclientes? mas (?:fiel|leal|constante|cumplido)(?:es|s)?\\b'), 'cliente que mas ha pagado'],
  [re('\\bde (?:donde|que parte|que ciudad|que pais) (?:son|vienen|es) (?:mis |los |la mayoria de )?(?:los )?clientes\\b'), 'clientes por ciudad'],
  [re('\\b(?:quien|quienes|clientes que) ya no (?:estan?|siguen?|compran?|quieren?)(?: conmigo| con nosotros| mas| aqui| seguir)*\\b'), 'quienes se fueron'],
  [re('\\b(?:que|cuales motivos) (?:dicen|dan|alegan|argumentan|cuentan) (?:los |las )?(?:que|clientes que) (?:se van|cancelan|se fueron|se retiran)\\b'), 'motivos de las bajas'],
  [re('\\bclientes (?:estrella|top|consentidos|preferidos|favoritos|buenos|grandes)\\b'), 'mejores clientes'],
  [re('\\b(?:les |le |me )?falta (?:el |su )?(telefono|celular|movil|numero|whatsapp)\\b'), 'no tienen $1'],
  [re('\\b(?:cuantos|cuantos clientes|cuantas personas) (?:se quedan|siguen|continuan|permanecen|repiten) (?:despues|mas alla|luego|tras|pasado)\\b.*'), 'cuantos clientes se quedan'],
  [re('\\b(?:se )?ha(?:n)? ido (?:alguien|algun cliente|alguno|clientes|muchos|varios)\\b'), 'quien cancelo'],
  [re('\\bquien(?:es)? (?:gasta|gastan|invierte|invierten) mas(?: conmigo| en el negocio)?\\b'), 'quien compra mas'],
  [re('\\bclientes (?:he|hemos) (?:conseguido|ganado|captado|logrado|sumado|traido)\\b'), 'clientes nuevos entraron'],
  // Fallas
  [re('^(?:y )?de que se quejan(?: mas)?(?: los clientes| la gente)?(?: mas)?(?=[?.! ]*$)'), 'que falla se repite mas'],
  [re('\\b(?:reportes?|casos|tickets?|quejas) (?:sin (?:atender|resolver|revisar|cerrar|solucionar)|pendientes|abiertos)\\b'), 'fallas pendientes'],
  [re('\\b(que|cual|cuales) cuentas? (?:estan?|andan?|tienen?|hay) (?:con )?(?:problemas?|fallas?|danos?|errores)\\b(?!.*\\bmas\\b)'), 'que cuentas estan caidas'],
  [re('\\b(que|cual) cuenta (?:es la que )?(?:se cae|se dana|falla|molesta|se bloquea) mas\\b'), 'que cuenta falla mas'],
  [re('\\b(?:ya )?se (?:arreglo|arreglaron|soluciono|solucionaron|resolvio) (?:todo|todas|todos|las fallas|los danos)\\b'), 'hay fallas sin resolver'],
  [re('\\breportes (hubo|hay|tuve|tuvimos|llegaron|he tenido)\\b'), 'fallas $1'],
  [re('\\b(?:falla|problema|dano|error|queja|reclamo)s? (?:es (?:el|la) )?que mas (?:se )?(?:repite|repiten|sale|salen|pasa|pasan|reportan|molesta|tengo|tenemos|dan?)\\b'), 'falla mas comun'],
  [re('\\bcuantas veces (?:ha |se ha |se )?(?:fallo|fallado|cayo|caido|dano|danado)\\b(?: (?:la|en la))?'), 'cuantas fallas tuvo la cuenta'],
  [re('\\bQUIEN (?:han? tenido|tienen?|tuvieron|han? reportado|reportan) mas (?:problemas?|fallas?|danos?|quejas?|reportes?)\\b'), 'que clientes reportan mas fallas'],
  [re('^(?:y )?(?:que|cuales) (?:cosas? )?(?:esta|estan|anda|andan|sigue|siguen) (?:fallando|caid[oa]s?|danad[oa]s?)(?: (?:ahora|ahorita|hoy|en este momento))?(?=[?.! ]*$)'), 'que fallas hay'],
  [re('\\b(?:me |nos )?(?:dan?|ponen?|causan?|traen?) mas (?:lata|guerra|lidia|problemas?|trabajo|dolor(?:es)? de cabeza)\\b|\\b(?:me |nos )?molestan? mas\\b'), 'falla mas'],
  // Planes
  [re('\\bplan(?:es)? (?:es el |es |son los )?que mas (?:se )?(?:piden?|compran?|venden?|vendo|sale|salen|llevan?|gusta)\\b'), 'plan mas vendido'],
  [re('\\b(?:cuantos|quienes) (?:clientes )?(?:hay|tengo|estan|son|van) (?:con|en|del?) (?:el )?PLAN\\b'), 'cuantos clientes tienen plan $1'],
  [re('\\bplan(es)? (?:que )?(?:casi )?(?:no|menos|nadie|nunca) (?:se )?(?:vende|venden|compra|compran|piden|sale|salen|gusta)n?\\b'), 'plan se vende menos'],
  [re('^(?:y )?cuanto (?:es|sale|seria|vale|cuesta)(?: en)? (?:el |un |por el )?PLAN(?=[?.! ]*$)'), 'cuanto vale el plan $1'],
  [re('\\ba (?:como|cuanto) (?:esta|tengo|tienes|tenemos|sale|vendo|vendemos|dejo|damos) (?:el |los )?PLAN\\b'), 'cuanto vale el plan $1'],
  [re('^(?:y )?(?:que|cuales) planes (?:son los que )?(?:manejo|manejamos|ofrezco|ofrecemos|vendo|vendemos|tengo|tenemos|existen|doy|damos)(?=[?.! ]*$)'), 'que planes hay'],
  // Excel
  [re('\\bcomo (?:bajo|saco|paso|obtengo|consigo|guardo)\\b(?=.*\\bexcel\\b)'), 'como exporto'],
  // Los nombres en inglés de los indicadores
  [re('\\b(?:monthly )?recurring revenue\\b'), 'mrr'], [re('\\b(?:customer )?life ?time value\\b|\\bclv\\b|\\bvalor de (?:la )?vida (?:de un |del |de cada |de los )?clientes?\\b|\\bvalor (?:economico )?del cliente\\b'), 'ltv'],
  [re('\\b(?:renewal|retention) rate\\b|\\bporcentaje de renovacion(?:es)?\\b'), 'tasa de renovacion'], [re('\\brecovery rate\\b'), 'tasa de recuperacion'],
  [re('\\b(?:revenue lost|lost revenue|revenue loss)\\b'), 'dinero perdido por cancelaciones'], [re('\\b(?:ingresos?|dinero|plata) perdid[oa]s?(?=[?.! ]*$)'), 'dinero perdido por cancelaciones'],
  [re('\\bdevices? distribution\\b'), 'distribucion de dispositivos'], [re('\\bchurn rate\\b'), 'churn'], [re('\\baverage revenue per (?:user|client|customer)\\b'), 'arpu'],
  // El negocio
  [re('\\bpaquetes\\b'), 'planes'], [re('\\bpaquete\\b'), 'plan'],
  [re('\\b(?:ingresos?|ventas|recaudo|facturacion|ganancias?) acumulad[oa]s?(?=[?.! ]*$)'), 'ingresos de este año'],
  [re('^(?:y )?(?:marchando|andando|caminando) (?:todo|el negocio|la cosa|esto)\\b'), 'como va el negocio'], // sin el "cómo está" del saludo
  [re('\\ben que (?:estoy|estamos|voy) (?:fallando|mal|equivocad[oa])\\b'), 'que deberia mejorar'],
  [re('\\bcomo (?:esta |va |viene )?(?:marchando|andando|caminando|funcionando) (?:todo|el negocio|la cosa|esto)\\b'), 'como va el negocio'],
  [re('^(?:y )?(?:hay |tienes )?(?:alguna |algunas )?(?:novedad|novedades|noticias?)(?=[?.! ]*$)'), 'novedades'],
  [re('^(?:y )?(?:y ahora que|que sigue|que mas hago|que hago ahora)(?=[?.! ]*$)'), 'que tengo que hacer hoy'],
  [re('^(?:y )?como (?:ando|andamos|voy|marcho|marchamos)(?=[?.! ]*$)'), 'como va el negocio'],
  [re('^(?:y )?(?:que (?:ha pasado|paso|ha habido|hubo)|que me perdi|que me he perdido)(?: (?:ayer|estos dias|ultimamente|en estos dias|esta semana|en la semana|hoy|mientras no estaba))?(?=[?.! ]*$)'), 'que hay de nuevo'],
];
const coloquial = (texto) => FRASES.reduce((t, [de, a]) => t.replace(de, a), texto);

module.exports = { FRASES, coloquial };
