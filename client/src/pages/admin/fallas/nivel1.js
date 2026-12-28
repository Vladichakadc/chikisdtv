// Soporte básico (nivel 1): lo que el cliente puede hacer solo, para enviarlo
// por WhatsApp en texto y en imágenes. Lo lee alguien con poca práctica: un
// gesto por paso, el nombre exacto de lo que ve y nada que le borre algo. Por
// eso no se incluye restablecer de fábrica ni combinaciones de botones (en el
// Fire TV, Derecha + Atrás lo borra todo). Los nombres de los menús del Fire TV
// salen de la ayuda de Amazon en español (es-US). La guía para quien atiende está
// en server/utils/catalogoFallas.js (GUIA_FALLA).
//
// Cada paso es [texto, escena, datos]; la escena se dibuja en DibujosGuia.jsx.
export const EQUIPOS = [['fire', 'Fire TV'], ['box', 'TV Box'], ['otro', 'Celular u otro']]

const EL = { fire: 'el Fire TV', box: 'el TV Box', otro: 'el equipo' }
const reiniciar = (e) => (e === 'otro'
  ? ['Apaga el equipo por completo, espera 1 minuto y enciéndelo de nuevo.', 'reloj', { titulo: 'Apagado', tiempo: '1 minuto' }]
  : [`Desconecta ${EL[e]} de la corriente: saca el cargador del enchufe. Espera 1 minuto y conéctalo de nuevo. Dale unos 2 minutos para que encienda.`, 'desenchufar', { equipo: e, tiempo: '1 minuto' }])
const router = (min = '1 minuto') => [`Desconecta de la corriente el router (el aparato del internet). Espera ${min} y conéctalo de nuevo. Dale unos 3 minutos más, hasta que las luces queden fijas.`, 'desenchufar', { equipo: 'router', tiempo: min }]
const ROUTER = router()
const YOUTUBE = ['Abre YouTube en ese mismo equipo y pon un video. Fíjate si carga bien o si se queda dando vueltas.', 'video']
const PROBAR = ['Abre la aplicación de TV y prueba un canal. Espera unos 20 segundos a que cargue.', 'canal']
const FOTO = ['Tómale una foto a lo que sale en la pantalla, que se pueda leer el aviso, y envíanosla por aquí.', 'foto']
const CERRAR = ['Cierra la aplicación por completo, que no quede abierta atrás, y vuelve a abrirla.', 'cerrar']
const APP = 'Aplicación de TV'

// ── Menús del Fire TV y de los equipos Android, pantalla por pantalla ──
// El Fire TV tiene dos pantallas de inicio: en la de 2026 ya no está la tuerca y
// Configuración se abre con el botón de las tres rayitas.
const fireAjustes = (opcion, tambien) => [
  ['Oprime la casita 🏠 del control. ¿Ves una tuerca ⚙️ al final de la fila de íconos? Entra ahí. ¿No la ves? Oprime el botón de las tres rayitas ☰, baja hasta *Configuración* y oprime el botón del centro.', 'fireEntrada'],
  [`Se abre una pantalla con cuadros. Busca *${opcion}*${tambien ? ` (en algunos equipos dice *${tambien}*)` : ''} y oprime el botón del centro.`, 'fireCuadros', { opcion }],
]
const fireLista = (texto, titulo, opciones, marcas) => [texto, 'fireLista', { titulo, opciones, marcas }]
const boxAjustes = (opcion) => [
  ['En la pantalla de inicio busca la tuerca ⚙️ de *Ajustes* o *Configuración*. Casi siempre está arriba a la derecha. Oprime *OK*. Si sale *Todos los ajustes*, entra ahí.', 'boxInicio'],
  [`En la lista que sale busca *${opcion}*${opcion === 'Preferencias del dispositivo' ? ' (en otros equipos dice *Sistema*)' : ''} y oprime *OK*.`, 'boxLista', { titulo: 'Ajustes', opciones: ['Red e Internet', 'Cuentas', 'Aplicaciones', 'Preferencias del dispositivo', 'Mandos y accesorios'], marcas: { [opcion]: 'si' } }],
]
const boxLista = (texto, titulo, opciones, marcas) => [texto, 'boxLista', { titulo, opciones, marcas }]
const otroLista = (texto, titulo, opciones, marcas) => [texto, 'celular', { titulo, opciones, marcas }]

const ADMINISTRAR = 'Administrar las apps instaladas'
const fireAplicaciones = [
  ...fireAjustes('Apps', 'Aplicaciones'),
  fireLista(`Baja hasta *${ADMINISTRAR}* y oprime el botón del centro.`, 'Apps', ['Appstore', ADMINISTRAR], { [ADMINISTRAR]: 'si' }),
]
const BORRAR = 'Oprime primero *Forzar detención* y después *Borrar caché*. Así no pierdes nada. No oprimas *Borrar datos*, porque te sacaría de tu cuenta.'
const marcasBorrar = { 'Forzar detención': '1', 'Borrar caché': '2', 'Borrar datos': 'no' }
const limpiar = (e) => ({
  fire: [
    ...fireAplicaciones,
    fireLista('Sale la lista de tus aplicaciones. Baja hasta la aplicación de TV y oprime el botón del centro.', 'Apps instaladas', ['Borrar todas las memorias caché…', APP, 'YouTube', 'Otra aplicación'], { [APP]: 'si' }),
    fireLista(BORRAR, APP, ['Abrir', 'Forzar detención', 'Desinstalar', 'Borrar datos', 'Borrar caché'], marcasBorrar),
  ],
  box: [
    ...boxAjustes('Aplicaciones'),
    boxLista('Busca la aplicación de TV y oprime *OK*. Si no la ves, entra a *Ver todas las aplicaciones*.', 'Aplicaciones', [APP, 'YouTube', 'Play Store', 'Ver todas las aplicaciones'], { [APP]: 'si' }),
    boxLista(BORRAR, APP, ['Abrir', 'Forzar detención', 'Desinstalar', 'Borrar datos', 'Borrar caché'], marcasBorrar),
  ],
  otro: [CERRAR],
}[e])

const zona = 'la del lugar donde vives (en Colombia es *Bogotá*)'
const ponerHora = (e) => ({
  fire: [
    ...fireAjustes('Preferencias'),
    fireLista('Baja hasta *Zona horaria* y oprime el botón del centro.', 'Preferencias', ['Control parental', 'Privacidad', 'Zona horaria', 'Idioma'], { 'Zona horaria': 'si' }),
    fireLista(`Elige ${zona}. La hora se corrige sola.`, 'Zona horaria', ['Bogotá', 'Caracas', 'Ciudad de México', 'Lima'], { Bogotá: 'si' }),
  ],
  box: [
    ...boxAjustes('Preferencias del dispositivo'),
    boxLista('Entra a *Fecha y hora*. En algunos equipos está dentro de *Sistema*.', 'Preferencias del dispositivo', ['Información', 'Fecha y hora', 'Idioma', 'Almacenamiento'], { 'Fecha y hora': 'si' }),
    boxLista(`Activa *Fecha y hora automáticas* (puede llamarse *Usar la hora de la red*). Luego entra a *Zona horaria* y elige ${zona}.`, 'Fecha y hora', ['Fecha y hora automáticas', 'Definir fecha', 'Definir hora', 'Zona horaria'], { 'Fecha y hora automáticas': '1', 'Zona horaria': '2' }),
  ],
  otro: [
    otroLista('Entra a los *Ajustes* del equipo, busca *Fecha y hora* y ábrela.', 'Ajustes', ['Wifi', 'Pantalla', 'Fecha y hora', 'Aplicaciones'], { 'Fecha y hora': 'si' }),
    otroLista(`Activa la opción automática. Revisa que la zona horaria sea ${zona}.`, 'Fecha y hora', ['Hora automática', 'Zona horaria: Bogotá'], { 'Hora automática': '1', 'Zona horaria: Bogotá': '2' }),
  ],
}[e])

const ENTRAR = [
  ['Busca en este chat el mensaje donde te enviamos tu usuario y tu contraseña.', 'chat', { texto: 'Tu usuario y tu contraseña', nuestro: true }],
  ['En la aplicación borra lo que esté escrito. Escribe de nuevo el usuario y la contraseña, despacio, tal como están y sin dejar espacios al final.', 'datos'],
  ['Revisa lo que más se confunde: el número 0 con la letra O, la l minúscula con la I mayúscula y el número 5 con la letra S.', 'confusos'],
]
const OTRO_INTERNET = [
  otroLista('Comparte internet desde tu celular. En los ajustes del celular busca *Zona wifi* o *Punto de acceso* y actívala.', 'Ajustes del celular', ['Wifi', 'Datos móviles', 'Zona wifi / Punto de acceso', 'Bluetooth'], { 'Zona wifi / Punto de acceso': 'si' }),
  ['En el equipo donde ves TV, entra a los ajustes de wifi y conéctate a la red de tu celular.', 'compartir'],
  [`${PROBAR[0]} Hazlo solo un momento, porque gasta los datos del celular.`, 'canal'],
  ['Cuéntanos si así funcionó y qué operador de internet tienes en casa (Claro, Movistar, Tigo u otro).', 'chat', { texto: 'Sí funcionó. En casa tengo Claro' }],
]
const volverAEntrar = (e) => [CERRAR, reiniciar(e), ROUTER, PROBAR]
const imagen = (e) => [YOUTUBE, ROUTER, reiniciar(e), PROBAR]
const aplicacion = (e) => [...limpiar(e), reiniciar(e), PROBAR]

const PILAS = ['Cámbiale las pilas al control por unas nuevas, ojalá alcalinas. Fíjate que el + y el – queden como muestra el dibujo de adentro.', 'pilas']
const CARGADOR = ['Conecta el cable a un enchufe de la pared, con su propio cargador. No uses la entrada USB del televisor, porque no le da suficiente energía.', 'pared']
const FUENTE = ['Con el control del televisor oprime el botón *Source*, *Input* o *Entrada*. Elige el HDMI donde quedó conectado.', 'fuente']
const sinUsarla = (accion) => `${accion} una aplicación que ya no uses y oprime *Desinstalar*. Repítelo con las que no uses, pero no borres la aplicación de TV.`
const OPCIONES_APP = ['Abrir', 'Forzar detención', 'Desinstalar', 'Borrar datos', 'Borrar caché']
const espacio = (e) => ({
  fire: [...fireAplicaciones, fireLista(sinUsarla('Entra a'), 'Aplicación que no usas', OPCIONES_APP, { Desinstalar: 'si' })],
  box: [...boxAjustes('Aplicaciones'), boxLista(sinUsarla('Entra a'), 'Aplicación que no usas', OPCIONES_APP, { Desinstalar: 'si' })],
  otro: [otroLista(sinUsarla('En los *Ajustes* del equipo entra a *Aplicaciones*. Elige'), 'Aplicación que no usas', ['Abrir', 'Desinstalar'], { Desinstalar: 'si' })],
}[e])
const LIMPIA_TV = 'Vuelve a la lista, entra a la aplicación de TV y oprime *Borrar caché*. No oprimas *Borrar datos*, porque te sacaría de tu cuenta.'
const soloCache = { 'Borrar caché': 'si', 'Borrar datos': 'no' }
const PROBAR_RATO = ['Enciéndelo y úsalo unos 15 minutos para ver si vuelve a pasar.', 'reloj', { titulo: 'Úsalo normal', tiempo: '15 minutos' }]

const PASOS = {
  'Sin señal': imagen,
  'Se congela': (e) => [
    YOUTUBE, ROUTER,
    ['Si puedes, acerca el equipo al router. Pide que nadie más descargue ni vea videos mientras pruebas.', 'cerca'],
    ...limpiar(e), PROBAR,
  ],
  'Pantalla negra': (e) => [
    ['Sal del canal, entra a otro y espera 20 segundos. Así sabemos si es un solo canal o son todos.', 'canal'],
    ...aplicacion(e),
  ],
  'Imagen borrosa o pixelada': (e) => [
    YOUTUBE, ROUTER,
    ['Si la aplicación te deja elegir la calidad, escoge *HD* o *FHD*.', 'reproductor', { titulo: 'Calidad', opciones: ['SD', 'HD', 'FHD'], elegir: 'HD' }],
    reiniciar(e), PROBAR,
  ],
  'Sin sonido': (e) => [
    ['Sube el volumen con el control del televisor y revisa que no esté en silencio 🔇.', 'volumen'],
    ['Prueba otro canal y luego un video de YouTube. Así sabemos si es un solo canal o es todo.', 'video'],
    ...(e === 'fire' ? [
      ...fireAjustes('Pantalla y sonido'),
      fireLista('Entra a *Audio*. Si ves *Dolby Digital Plus*, desactívalo. Si no lo ves, sigue con el otro paso.', 'Audio', ['Sonidos de navegación', 'Dolby Digital Plus: desactivado'], { 'Dolby Digital Plus: desactivado': 'si' }),
    ] : []),
    reiniciar(e), PROBAR,
  ],
  'Sonido desfasado de la imagen': (e) => [['Sal del canal y vuelve a entrar. Muchas veces se acomoda solo.', 'canal'], ...aplicacion(e)],

  'Faltan canales': volverAEntrar,
  'Películas o series no abren': (e) => [['Prueba con otra película o serie. Así sabemos si es una sola o son todas.', 'canal'], ...volverAEntrar(e)],
  'Guía de programación vacía': (e) => [...ponerHora(e), CERRAR],
  'Audio o subtítulos en otro idioma': () => [
    ['Pon la película o el canal y oprime el botón del centro del control (OK) para que salga el menú.', 'control', { tipo: 'box', boton: 'ok', nota: 'Botón del centro' }],
    ['Busca un ícono de audio, de subtítulos (CC) o una tuerca ⚙️. En *Audio* elige *Español* o *Latino*.', 'reproductor', { titulo: 'Audio', opciones: ['Inglés', 'Español', 'Portugués'], elegir: 'Español' }],
    ['Si no quieres subtítulos, en *Subtítulos* elige *Desactivado*.', 'reproductor', { titulo: 'Subtítulos', opciones: ['Desactivado', 'Español', 'Inglés'], elegir: 'Desactivado' }],
    ['Si no aparece español, dinos el nombre de la película o del canal.', 'chat', { texto: 'No sale en español en…' }],
  ],

  'Clave o acceso': () => ENTRAR,
  'Cuenta bloqueada': () => [
    ['No sigas intentando entrar por ahora: cada intento fallido puede alargar el bloqueo.', 'datos', { no: true }],
    ['Cierra la aplicación por completo, que no quede abierta atrás.', 'cerrar'],
    FOTO,
  ],
  'Límite de dispositivos': (e) => [
    ['Revisa si la aplicación está abierta en otro televisor, celular o equipo. Ciérrala por completo donde no la estés usando.', 'otros'],
    ['Espera 5 minutos sin abrirla en ningún equipo.', 'reloj', { titulo: 'Sin abrirla', tiempo: '5 minutos' }],
    reiniciar(e), PROBAR,
  ],
  'Aparece vencida estando al día': (e) => [CERRAR, reiniciar(e), PROBAR, ['Si sigue saliendo vencida, tómale una foto al aviso y envíanosla.', 'foto']],
  'Pide iniciar sesión de nuevo': () => [...ENTRAR, PROBAR],

  'La aplicación no abre': aplicacion,
  'La aplicación se cierra sola': aplicacion,
  'La aplicación pide actualizar': (e) => [
    ['Si el aviso sale dentro de la aplicación, oprime *Actualizar* y espera a que termine, sin apagar el equipo.', 'aviso', { texto: 'Hay una versión nueva', boton: 'Actualizar' }],
    ['Si no avanza, revisa el internet: abre YouTube y pon un video.', 'video'],
    reiniciar(e),
    ['No descargues la aplicación de otras páginas. Si sigue pidiendo actualizar, envíanos una foto del aviso.', 'foto'],
  ],
  'La aplicación ya no aparece': (e) => [
    ...({
      fire: [
        ['Oprime la casita 🏠 del control. Busca la fila donde están tus aplicaciones (YouTube, Netflix) y con la flecha ve hacia la derecha hasta el final. Fíjate si está la aplicación de TV.', 'fireFila'],
        ['Si al final de la fila hay un ícono de cuadritos, entra con el botón del centro: ahí salen todas. Si no lo hay, sigue con el otro paso.', 'apps'],
      ],
      box: [['En la pantalla de inicio busca *Aplicaciones* o *Mis aplicaciones*. Revisa toda la lista hasta el final.', 'apps']],
      otro: [['Busca la aplicación por su nombre en la lista de todas las aplicaciones.', 'apps']],
    }[e]),
    reiniciar(e), FOTO,
  ],
  'Error al instalar o actualizar la aplicación': (e) => [
    YOUTUBE, ...espacio(e), reiniciar(e),
    ['Intenta instalar otra vez. Si vuelve a salir el error, tómale una foto y envíanosla.', 'foto'],
  ],

  'FlujoTV: error 500': () => OTRO_INTERNET,
  'FlujoTV: error 506': (e) => [...ponerHora(e), router('5 minutos'), PROBAR],
  'FlujoTV: error 508': () => ENTRAR,
  'FlujoTV: error 509': (e) => [
    ...limpiar(e),
    ['Vuelve a abrir la aplicación y mira si entra.', 'canal'],
    ['Si sale otra vez el error, puede que tengas una versión anterior. Avísanos y te ayudamos a instalar la última.', 'chat', { texto: 'Me sigue saliendo el error 509' }],
  ],
  'FlujoTV: error 513': () => ENTRAR,
  'FlujoTV: Time Out': (e) => [YOUTUBE, ROUTER, reiniciar(e), PROBAR],

  // Amazon desactiva aplicaciones a distancia y dice que no hace excepciones:
  // reiniciar o reinstalar no lo arregla, así que no se le pide al cliente.
  'Fire TV: bloquea la aplicación': () => [
    FOTO,
    ['Lee el aviso. Si dice que la aplicación fue *desactivada* o *deshabilitada*, no es culpa tuya ni de tu internet: es una decisión de Amazon.', 'aviso', { texto: 'Aplicación desactivada', nota: 'No es culpa tuya' }],
    ['No sigas videos ni descargues programas que prometen desbloquearla: pueden dañar el equipo o robar tus datos.', 'noBorrar', { boton: 'Desbloquear gratis' }],
    ['Espera nuestra respuesta. Con tu foto te decimos qué opciones tienes para seguir viendo tu servicio.', 'chat', { texto: 'Te envío la foto del aviso' }],
  ],
  'Fire TV: no deja instalar aplicaciones': (e) => [FOTO, ...espacio(e), reiniciar(e), ['Intenta instalar otra vez y cuéntanos qué sale. No descargues programas de otras páginas.', 'chat', { texto: 'Ahora me sale…' }]],
  'Fire TV: pide cuenta de Amazon': () => [
    ['Mira el televisor: debe salir un código de letras y números. Déjalo ahí.', 'codigo'],
    ['En tu celular, conectado a internet, abre la página *amazon.com/code*', 'celular', { titulo: 'amazon.com/code', opciones: ['Escribe el código:', 'A B C 1 2 3'], marcas: {} }],
    ['Entra con tu cuenta de Amazon, la misma que usaste al instalar el Fire TV. Si no la recuerdas, avísanos.', 'celular', { titulo: 'Iniciar sesión', opciones: ['Tu correo de Amazon', 'Tu contraseña', 'Continuar'], marcas: { Continuar: 'si' } }],
    ['Escribe el código que sale en el televisor y oprime *Registrar dispositivo*.', 'celular', { titulo: 'amazon.com/code', opciones: ['A B C 1 2 3', 'Registrar dispositivo'], marcas: { 'Registrar dispositivo': 'si' } }],
    ['Espera 1 minuto. El Fire TV pasa solo a la pantalla de inicio. Por seguridad, no nos envíes tu contraseña de Amazon ni cierres esa cuenta en el Fire TV.', 'fireListo'],
  ],
  'Fire TV: no enciende o se queda en el logo': () => [
    ['Desconecta el Fire TV de la corriente y también del televisor. Espera 5 minutos.', 'desenchufar', { equipo: 'fire', tiempo: '5 minutos', sigue: true }],
    ['Conéctalo al televisor en otra entrada HDMI, distinta a la de antes. Empújalo hasta el fondo.', 'puertos', { equipo: 'fire' }],
    CARGADOR, FUENTE,
    ['Si sale el logo, déjalo quieto 25 minutos, sin desconectarlo.', 'logo', { tiempo: '25 minutos' }],
    ['Si nada cambia, prueba con otro cable y otro cargador de celular.', 'cable'],
  ],
  'Fire TV: se reinicia o se calienta': () => [
    ['Desconecta el Fire TV de la corriente y déjalo enfriar 30 minutos.', 'enfriar', { equipo: 'fire', tiempo: '30 minutos' }],
    CARGADOR,
    ['Déjalo donde le entre aire. Si trae el cable corto HDMI, úsalo para que no quede pegado al televisor.', 'puertos', { equipo: 'fire', extension: true }],
    PROBAR_RATO,
  ],
  'Fire TV: lento o sin espacio': () => [
    reiniciar('fire'), ...fireAplicaciones,
    fireLista('Oprime *Borrar todas las memorias caché de las apps* y luego *Confirmar*. Así no pierdes tus cuentas ni tus datos. Si no te sale esa opción, sigue con el otro paso.', 'Apps instaladas', ['Borrar todas las memorias caché…', APP, 'YouTube', 'Otra aplicación'], { 'Borrar todas las memorias caché…': 'si' }),
    fireLista(sinUsarla('En esa misma lista entra a'), 'Aplicación que no usas', OPCIONES_APP, { Desinstalar: 'si' }), PROBAR,
  ],
  'Fire TV: el control no responde': () => [
    PILAS,
    ['Párate a menos de 3 metros del televisor y deja oprimida la casita 🏠 durante 10 segundos, sin soltarla. Mira si ya responde.', 'control', { tipo: 'fire', boton: 'casa', nota: '10 segundos sin soltar' }],
    ['Si no responde, sácale las pilas al control y desconecta el Fire TV de la corriente. Espera 1 minuto.', 'desenchufar', { equipo: 'fire', tiempo: '1 minuto', sigue: true }],
    ['Conecta el Fire TV y espera a que salga la imagen en el televisor. Si dice que no encuentra el control, es normal: sigue con el otro paso.', 'aviso', { texto: 'No se encuentra el control', nota: 'Es normal' }],
    ['Ponle las pilas al control y deja oprimida la casita 🏠 otros 10 segundos. Si el control tiene luz, titila en azul cuando se conecta.', 'control', { tipo: 'fire', boton: 'casa', nota: 'Otros 10 segundos' }],
    ['Si sigue igual, descarga en tu celular la aplicación *Amazon Fire TV*. Con el celular en el mismo wifi, te sirve de control mientras tanto.', 'celularControl'],
  ],
  'Fire TV: el televisor no lo detecta': () => [
    ['Con el control del televisor (no el del Fire TV), oprime *Source*, *Input* o *Entrada*. Prueba cada opción *HDMI* y espera 10 segundos en cada una.', 'fuente'],
    ['Desconecta el Fire TV de la corriente y del televisor. Espera 1 minuto.', 'desenchufar', { equipo: 'fire', tiempo: '1 minuto', sigue: true }],
    ['Conéctalo directo al televisor, sin barra de sonido ni otro aparato en medio. Usa otra entrada HDMI y empújalo hasta el fondo.', 'puertos', { equipo: 'fire' }],
    CARGADOR, FUENTE,
    ['Si puedes, pruébalo en otro televisor y cuéntanos si ahí se ve.', 'chat', { texto: 'En el otro televisor sí se ve' }],
  ],

  'TV Box: no enciende o se queda en el logo': () => [
    ['Mira si el TV Box tiene una luz prendida y de qué color es.', 'luz'],
    ['Desconéctalo de la corriente y del televisor. Espera 5 minutos.', 'desenchufar', { equipo: 'box', tiempo: '5 minutos', sigue: true }],
    ['Conéctalo con su propio cargador a otro enchufe de la pared, uno que sepas que funciona.', 'pared', { equipo: 'box' }],
    ['Conecta el cable HDMI en otra entrada del televisor. Empújalo hasta el fondo.', 'puertos', { equipo: 'box' }],
    FUENTE,
    ['Si sale el logo, espera 15 minutos sin desconectarlo. Luego cuéntanos qué ves y el color de la luz.', 'logo', { tiempo: '15 minutos' }],
  ],
  'TV Box: se reinicia o se calienta': () => [
    ['Desconecta el TV Box de la corriente y déjalo enfriar 30 minutos.', 'enfriar', { equipo: 'box', tiempo: '30 minutos' }],
    ['Ponlo en un lugar abierto, sin nada encima y lejos de otros aparatos que calienten.', 'aire'],
    ['Conéctalo con su propio cargador directo a un enchufe de la pared, no a una multitoma.', 'pared', { equipo: 'box', multitoma: true }],
    PROBAR_RATO,
  ],
  'TV Box: lento o sin espacio': () => [
    reiniciar('box'), ...espacio('box'),
    boxLista(LIMPIA_TV, APP, OPCIONES_APP, soloCache), PROBAR,
  ],
  'TV Box: el control no responde': () => [
    PILAS,
    ['Quita lo que esté delante del TV Box. Párate cerca y apunta el control directo hacia él.', 'apuntar'],
    reiniciar('box'),
    ['Prueba otra vez el control, oprimiendo las flechas y el botón OK.', 'control', { tipo: 'box', boton: 'ok', nota: 'Flechas y OK' }],
    ['Si tienes un mouse de computador con cable, conéctalo al USB del TV Box: te sirve para manejarlo mientras tanto.', 'mouse'],
    ['Si sigue igual, envíanos una foto del control y otra del TV Box para decirte cómo volver a conectarlos.', 'fotoControl'],
  ],
  'TV Box: el televisor no lo detecta': () => [
    ['Mira si el TV Box tiene una luz prendida. Si no la tiene, conéctalo a otro enchufe.', 'luz'],
    ['Con el control del televisor (no el del TV Box), oprime *Source*, *Input* o *Entrada*. Prueba cada opción *HDMI* y espera 10 segundos en cada una.', 'fuente'],
    ['Desconecta el cable HDMI de los dos lados y vuelve a conectarlo hasta el fondo, en otra entrada del televisor.', 'puertos', { equipo: 'box' }],
    FUENTE,
    ['Si puedes, prueba con otro cable HDMI o en otro televisor, y cuéntanos si ahí se ve.', 'chat', { texto: 'En el otro televisor sí se ve' }],
  ],
  'TV Box: fecha y hora mal': () => [...ponerHora('box'), reiniciar('box'), PROBAR],
  'Android desactualizado o no compatible': (e) => [
    ...({
      fire: [
        ...fireAjustes('Mi Fire TV'),
        fireLista('Entra a *Acerca de* y luego a *Buscar actualizaciones*. Si aparece una, instálala.', 'Mi Fire TV', ['Acerca de', 'Buscar actualizaciones', 'Reiniciar'], { 'Acerca de': '1', 'Buscar actualizaciones': '2' }),
      ],
      box: [
        ...boxAjustes('Preferencias del dispositivo'),
        boxLista('Entra a *Información* y luego a *Actualización del sistema*. Si aparece una, instálala.', 'Preferencias del dispositivo', ['Información', 'Actualización del sistema', 'Fecha y hora'], { Información: '1', 'Actualización del sistema': '2' }),
      ],
      otro: [otroLista('Entra a los *Ajustes* del equipo y busca *Actualización del sistema*. Puede estar dentro de *Sistema* o de *Información*. Si aparece una, instálala.', 'Ajustes', ['Sistema', 'Actualización del sistema'], { 'Actualización del sistema': 'si' })],
    }[e]),
    ['No apagues el equipo mientras se actualiza. Puede tardar varios minutos.', 'reloj', { titulo: 'Actualizando', tiempo: 'No lo apagues' }],
    PROBAR,
    ['Si no hay actualizaciones, envíanos una foto de esa pantalla para decirte si el equipo sirve.', 'foto'],
  ],

  'El equipo no conecta al wifi': (e) => [
    ['Mira si tu celular navega con el wifi de la casa. Si tampoco puede, el problema es el internet y no el equipo.', 'celularWifi'],
    ROUTER, reiniciar(e),
    ...({
      fire: [...fireAjustes('Red'), fireLista('Elige el nombre de tu wifi. Si tienes dos parecidos y el router está lejos, usa el que *no* dice 5G.', 'Red', ['MiCasa', 'MiCasa_5G', 'Vecino'], { MiCasa: 'si' })],
      box: [...boxAjustes('Red e Internet'), boxLista('Elige el nombre de tu wifi. Si tienes dos parecidos y el router está lejos, usa el que *no* dice 5G.', 'Red e Internet', ['MiCasa', 'MiCasa_5G', 'Vecino'], { MiCasa: 'si' })],
      otro: [otroLista('En los *Ajustes* del equipo entra a *Wifi* y elige el nombre de tu wifi. Si tienes dos parecidos y el router está lejos, usa el que *no* dice 5G.', 'Wifi', ['MiCasa', 'MiCasa_5G', 'Vecino'], { MiCasa: 'si' })],
    }[e]),
    ['Escribe la contraseña del wifi con cuidado: importan las mayúsculas y las minúsculas. Casi siempre está en una etiqueta debajo del router.', 'claveWifi'],
  ],
  'Internet lento o inestable': (e) => [
    ROUTER,
    ['Acerca el equipo al router, o quita lo que haya en medio. Pide que nadie más descargue ni vea videos mientras pruebas.', 'cerca'],
    YOUTUBE, reiniciar(e),
    ['Si YouTube también se queda cargando, llama a tu operador de internet y diles que revisen la velocidad.', 'llamar'],
  ],
  'Solo falla con un operador de internet': () => OTRO_INTERNET,
  Otra: (e) => [CERRAR, reiniciar(e), ROUTER, PROBAR, ['Si sigue fallando, tómale una foto o un video corto a la pantalla y envíanoslo.', 'foto']],
}

// Las que casi siempre se arreglan de este lado: se le dice que también lo miramos
const TAMBIEN_NOSOTROS = new Set(['Sin señal', 'Faltan canales', 'Películas o series no abren', 'Guía de programación vacía', 'Cuenta bloqueada', 'Límite de dispositivos', 'Aparece vencida estando al día', 'Fire TV: bloquea la aplicación'])
export const revisamosNosotros = (tipo) => TAMBIEN_NOSOTROS.has(tipo)

const equipoFijo = (tipo) => (tipo.startsWith('Fire TV:') ? 'fire' : tipo.startsWith('TV Box:') ? 'box' : null)
export const pasosNivel1 = (tipo, equipo = 'fire') => (PASOS[tipo] || PASOS.Otra)(equipoFijo(tipo) || equipo)
  .map(([texto, escena, datos = {}]) => ({ texto, escena, datos }))
// Solo se pregunta por el equipo cuando los pasos cambian
export const dependeDelEquipo = (tipo) => new Set(EQUIPOS.map(([e]) => pasosNivel1(tipo, e).map(p => p.texto).join())).size > 1
export const conGuia = Object.keys(PASOS)

// Reparte los pasos en imágenes de tamaño parecido. WhatsApp achica las muy
// largas y la letra deja de leerse, por eso van máximo 2 por imagen.
export const POR_IMAGEN = 2
export function enImagenes(pasos) {
  const n = Math.ceil(pasos.length / POR_IMAGEN)
  const corto = Math.floor(pasos.length / n)
  const largas = pasos.length % n
  let desde = 0
  return Array.from({ length: n }, (_, i) => {
    const hasta = desde + corto + (i < largas ? 1 : 0)
    const parte = pasos.slice(desde, hasta).map((p, j) => ({ ...p, numero: desde + j + 1 }))
    desde = hasta
    return parte
  })
}
