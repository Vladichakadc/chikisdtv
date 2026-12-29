// Soporte básico (nivel 1): lo que el cliente puede hacer solo, para enviarlo
// por WhatsApp en texto y en imágenes. Lo lee alguien con poca práctica: un
// gesto por paso, el nombre exacto de lo que ve y nada que le borre algo. Por
// eso no se incluye restablecer el equipo de fábrica. La única combinación de
// botones es la que reinicia el control, y se hace con el Fire TV desconectado:
// encendido, Derecha + Atrás lo borraría todo. Los menús del Fire TV y los pasos
// del control salen de la ayuda de Amazon en español (es-US). La guía para quien atiende está
// en server/utils/catalogoFallas.js (GUIA_FALLA).
//
// Cada paso es [texto, escena, datos]; la escena se dibuja en DibujosGuia.jsx.
// Las guías largas van por partes, para que el cliente diga en cuál quedó.
export const EQUIPOS = [['fire', 'Fire TV'], ['box', 'TV Box'], ['otro', 'Celular u otro']]

// El control se reinicia distinto según el modelo, que se reconoce por sus botones
export const CONTROLES = [['volumen', 'Con volumen'], ['microfono', 'Solo micrófono'], ['basico', 'Sin micrófono']]
const CONTROL_FIRE = 'Fire TV: el control no responde'
export const preguntaControl = (tipo) => tipo === CONTROL_FIRE

const parte = (titulo, ...pasos) => pasos.map(([texto, escena, datos], i) => [texto, escena, datos, i ? undefined : titulo])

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
// El Fire TV pregunta antes de borrar; en algunas versiones no
const fireConfirmar = (pregunta) => ['Si sale una pregunta para confirmar, elige *Confirmar* y oprime el botón del centro. Si no sale nada, ya quedó.', 'fireConfirmar', { pregunta }]
const limpiar = (e) => ({
  fire: [
    ...fireAplicaciones,
    fireLista('Sale la lista de tus aplicaciones. Baja hasta la aplicación de TV y oprime el botón del centro.', 'Apps instaladas', ['Borrar todas las memorias caché…', APP, 'YouTube', 'Otra aplicación'], { [APP]: 'si' }),
    fireLista(BORRAR, APP, ['Abrir', 'Forzar detención', 'Desinstalar', 'Borrar datos', 'Borrar caché'], marcasBorrar),
    fireConfirmar('¿Borrar la caché?'),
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
const volverAEntrar = (e) => [...parte('Reinicia la aplicación y el equipo', CERRAR, reiniciar(e)), ...parte('Reinicia el internet y prueba', ROUTER, PROBAR)]
const imagen = (e) => [...parte('Revisa tu internet', YOUTUBE, ROUTER), ...parte('Reinicia el equipo y prueba', reiniciar(e), PROBAR)]
const aplicacion = (e) => [...parte('Limpia la aplicación', ...limpiar(e)), ...parte('Reinicia el equipo y prueba', reiniciar(e), PROBAR)]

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

// Primero lo sencillo, luego reiniciar el control y al final sincronizarlo. El
// Fire TV va desconectado mientras se oprimen los botones: así no recibe órdenes.
const SIN_CORRIENTE = 'Desconecta el Fire TV de la corriente y también del televisor. Déjalo así 1 minuto y sigue con el otro paso.'
const SACAR_PILAS = ['Suelta los botones, espera 5 segundos y sácale las pilas al control.', 'sacarPilas', { sigue: true }]
const juntos = (texto, botones, tipo = 'fire') => [`Con el Fire TV todavía desconectado, oprime al mismo tiempo ${texto}. Sostenlos 12 segundos: cuenta despacio hasta 12 sin soltar ninguno.`, 'combo', { tipo, botones, tiempo: '12 segundos', sigue: true }]
const VINCULAR = ['Ponle las pilas al control y oprime la casita 🏠 una vez. Si no responde, párate a menos de 3 metros y déjala oprimida 10 segundos. Si el control tiene luz, titila en azul cuando queda conectado.', 'sincronizado']
const ESPERAR_AVISO = ['Conecta el Fire TV al televisor y a la corriente. Espera a que en la pantalla salga el aviso de que no detecta el control. Es normal: todavía no le pongas las pilas.', 'aviso', { texto: 'No se detecta el control', nota: 'Es normal', sigue: true }]
const REINICIAR_CONTROL = {
  volumen: () => [
    ...parte('Reinicia el control', [SIN_CORRIENTE, 'desenchufar', { equipo: 'fire', tiempo: '1 minuto', sigue: true }],
      juntos('estos tres botones: la flecha *izquierda* ◀, *Atrás* ↩ y las tres rayitas ☰', ['izquierda', 'atras', 'menu']), SACAR_PILAS),
    ...parte('Sincroniza el control', ESPERAR_AVISO, VINCULAR),
  ],
  microfono: () => [
    ...parte('Reinicia el control', [SIN_CORRIENTE, 'desenchufar', { equipo: 'fire', tiempo: '1 minuto', sigue: true }],
      juntos('estos dos botones: la flecha *izquierda* ◀ y las tres rayitas ☰', ['izquierda', 'menu'], 'microfono'), SACAR_PILAS),
    ...parte('Sincroniza el control', ESPERAR_AVISO, [VINCULAR[0], 'sincronizado', { tipo: 'microfono' }]),
  ],
  basico: () => [
    ...parte('Reinicia el control',
      ['Deja oprimida la casita 🏠 y, sin soltarla, oprime 3 veces las tres rayitas ☰. Suelta la casita y oprime otras 9 veces las tres rayitas ☰.', 'combo', { tipo: 'basico', botones: ['casa', 'menu'], veces: true }],
      ['Sácale las pilas al control. Desconecta el Fire TV de la corriente y del televisor, y déjalo así 1 minuto.', 'desenchufar', { equipo: 'fire', tiempo: '1 minuto', sigue: true }]),
    ...parte('Sincroniza el control',
      ['Ponle las pilas al control. Después conecta el Fire TV al televisor y a la corriente, y espera a que salga la pantalla de inicio.', 'fireListo'],
      ['Deja oprimida la casita 🏠 durante 40 segundos, sin soltarla. Suéltala y espera 1 minuto más, sin tocar nada.', 'control', { tipo: 'basico', boton: 'casa', nota: '40 segundos sin soltar' }]),
  ],
}
const controlFire = (_, control) => [
  ...parte('Revisa las pilas', PILAS,
    ['Párate a menos de 3 metros del televisor y deja oprimida la casita 🏠 durante 10 segundos, sin soltarla. Mira si ya responde.', 'control', { tipo: control === 'volumen' ? 'fire' : control, boton: 'casa', nota: '10 segundos sin soltar' }]),
  ...REINICIAR_CONTROL[control](),
  ...parte('Si todavía no responde, usa tu celular',
    ['Descarga la aplicación *Amazon Fire TV* en tu celular, conectado al mismo wifi del Fire TV. Entra con tu cuenta de Amazon, elige tu Fire TV y sigue lo que salga en la pantalla. Ya puedes manejarlo desde el celular.', 'celularControl'],
    fireLista('Con el celular entra a *Configuración*, *Controles remotos y dispositivos Bluetooth*, *Controles remotos Amazon Fire TV* y *Agregar nuevo control remoto*. Deja oprimida la casita 🏠 del control 10 segundos y elígelo cuando aparezca.', 'Controles remotos', ['Agregar nuevo control remoto', 'Tu control remoto'], { 'Agregar nuevo control remoto': '1', 'Tu control remoto': '2' })),
]

// ── Instalar con Downloader ── Según la guía de su creador (AFTVnews) y los
// menús del Fire TV. El código lo envía el negocio: aquí nunca va uno escrito.
// Si Amazon bloqueó la aplicación o el modelo no la acepta, no hay cómo evitarlo.
const DESARROLLO = 'Opciones para desarrolladores'
const DESCONOCIDAS = 'Instalar apps desconocidas'
const MI_FIRE = (marcas, extra = []) => ['Mi Fire TV', ['Acerca de', ...extra, 'Reiniciar'], marcas]
const pregunta = (texto, datos) => [texto, 'fireConfirmar', datos]
const BUSCAR_DOWNLOADER = (e) => [`${e === 'fire' ? 'En la pantalla de inicio entra a la lupa 🔍' : 'Abre la *Play Store* y entra a la lupa 🔍'}, escribe *Downloader* y elige la de ícono naranja, de *AFTVnews*. Es gratis: si te pide pagar, no es esa.`, 'tienda', {}]
const CODIGO = ['Abre *Downloader*, escribe el código que te enviamos y oprime *Ir* (puede decir *Go*). El botón *#* abre un teclado de números. No uses códigos de otras páginas.', 'downloader', {}]
const INSTALAR = pregunta('Espera a que descargue, sin salir. Después oprime *Instalar* y, cuando termine, *Listo*.', { pregunta: '¿Instalar esta aplicación?', detalle: 'Aplicación de TV', si: 'Instalar' })
const BORRAR_ARCHIVO = pregunta('Vuelves a Downloader. Oprime *Eliminar* (o *Delete*): borra solo el archivo descargado y te deja más espacio. La aplicación queda instalada.', { pregunta: '¿Eliminar el archivo?', detalle: 'La aplicación queda instalada', no: 'Listo', si: 'Eliminar' })
const VACIAR = ['En *Downloader* abre el menú ☰, entra a *Archivos* (o *Files*) y elige *Eliminar todos* (o *Delete All Files*). Son archivos viejos: tus aplicaciones no se borran.', 'downloader', { archivos: true }]
const permisoFire = (oculto) => [
  ...fireAjustes('Mi Fire TV'),
  ['Entra a *Acerca de*. Párate en el primer renglón, que es el nombre de tu Fire TV, y oprime 7 veces seguidas el botón del centro. Sale un aviso de que ya eres desarrollador.', 'fireSiete'],
  fireLista(`Oprime *Atrás* ↩ una vez. Ahora sale *${DESARROLLO}*: entra ahí.`, ...MI_FIRE({ [DESARROLLO]: 'si' }, [DESARROLLO])),
  fireLista(`Entra a *${DESCONOCIDAS}*, busca *Downloader* y oprime el botón del centro hasta que diga *Activado*. ${oculto ? 'Si Downloader no está en la lista, sigue con el otro paso.' : 'En equipos anteriores es un solo renglón: *Apps de origen desconocido*.'}`, 'Apps desconocidas', ['Downloader: Activado', 'Otra: Desactivado'], { 'Downloader: Activado': 'si' }),
]
const permisoBox = [
  ...boxAjustes('Aplicaciones'),
  boxLista('Entra a *Seguridad y restricciones* y luego a *Orígenes desconocidos*. Activa *Downloader*. Si no ves ese menú, sigue: el equipo te pide el permiso al instalar.', 'Orígenes desconocidos', ['Downloader', 'Otra aplicación'], { Downloader: 'si' }),
]
const permiso = (e, oculto) => (e === 'fire' ? permisoFire(oculto) : permisoBox)
// Un celular no necesita Downloader: abre el enlace en su navegador
const instalarCelular = [
  otroLista('Downloader es para el televisor. En el celular abre el enlace que te enviamos por este chat y descarga el archivo.', 'Enlace que te enviamos', ['Descargar archivo'], { 'Descargar archivo': 'si' }),
  otroLista('Abre el archivo descargado. Si el celular pide permiso, entra a *Ajustes*, activa *Permitir de esta fuente* y oprime *Atrás* ↩.', 'Apps desconocidas', ['Permitir de esta fuente'], { 'Permitir de esta fuente': 'si' }),
  otroLista('Oprime *Instalar* y, al terminar, *Abrir*.', '¿Instalar esta aplicación?', ['Cancelar', 'Instalar'], { Instalar: 'si' }),
]
const conDownloader = (e) => (e === 'otro' ? instalarCelular : [
  ...parte('Instala Downloader', BUSCAR_DOWNLOADER(e),
    ['Oprime *Descargar* u *Obtener* y espera a que termine. No la abras todavía. ¿No te sale? Escríbenos: hay modelos nuevos de Fire TV que no la aceptan.', 'tienda', { boton: true }]),
  ...parte('Dale permiso para instalar', ...permiso(e)),
  ...parte('Descarga e instala',
    pregunta('Abre *Downloader*. Si te pide acceso a tus archivos, elige *Permitir*.', { pregunta: '¿Permitir el acceso?', detalle: 'Downloader quiere guardar archivos', no: 'Rechazar', si: 'Permitir' }),
    CODIGO, INSTALAR, BORRAR_ARCHIVO),
])
const OTRA_VEZ = ['Vuelve a escribir el código en *Downloader*, despacio y número por número. Oprime *Ir* y espera a que la descarga llegue al final.', 'downloader', {}]
const SIGUE_FOTO = ['Si vuelve a salir el aviso, no lo intentes más. Tómale una foto que se pueda leer y envíanosla.', 'foto']
const FOTO_MODELO = ['Tómale una foto a esa pantalla, donde se lean el nombre y la versión, y envíanosla. Con eso te decimos si tu equipo acepta la aplicación.', 'foto']

const PASOS = {
  'Downloader: no aparece en la tienda': (e) => (e === 'fire' ? [
    BUSCAR_DOWNLOADER(e), ...fireAjustes('Mi Fire TV'),
    fireLista('Si no te salió, entra a *Acerca de*. Ahí están el nombre de tu Fire TV y la versión.', ...MI_FIRE({ 'Acerca de': 'si' })), FOTO_MODELO,
  ] : [BUSCAR_DOWNLOADER(e), YOUTUBE, reiniciar(e), ['Búscala otra vez. Si no sale, tómale una foto a la pantalla y envíanosla.', 'foto']]),
  'Downloader: sin permiso para instalar': (e) => (e === 'fire' ? [
    ...parte('Activa el permiso', ...permisoFire(true)),
    ...parte('Si Downloader no sale en la lista', reiniciar(e),
      fireLista('Vuelve a *Mi Fire TV*, entra a *Acerca de* y luego a *Buscar actualizaciones*. Instala la que aparezca y mira otra vez la lista.', 'Mi Fire TV', ['Acerca de', 'Buscar actualizaciones'], { 'Acerca de': '1', 'Buscar actualizaciones': '2' })),
    ['Si todavía no sale, tómale una foto a la lista y envíanosla. No instales otros programas para cambiar el permiso.', 'foto'],
  ] : [...permisoBox, INSTALAR, SIGUE_FOTO]),
  'Downloader: el código no abre o no descarga': (e) => [
    ...parte('Revisa el código', ['Compara el código con el que te enviamos en este chat. Son solo números, sin espacios ni letras.', 'chat', { texto: 'Tu código para Downloader', nuestro: true }], OTRA_VEZ),
    ...parte('Revisa tu internet y el espacio', YOUTUBE, ROUTER, VACIAR),
    ['Intenta con el código una última vez. Si no descarga, tómale una foto a lo que sale y envíanosla.', 'foto'],
  ],
  'Downloader: dice aplicación no instalada': (e) => [
    ...parte('Libera espacio e intenta otra vez', VACIAR, reiniciar(e), CODIGO, INSTALAR),
    ...parte('Si sigue igual', FOTO, ['Si tienes una versión anterior y todavía te abre, no la borres. Espera nuestra respuesta: te decimos si hay que quitarla primero.', 'noBorrar', {}]),
  ],
  'Downloader: error al analizar el paquete': (e) => [
    ...parte('Borra el archivo dañado', VACIAR, YOUTUBE), ...parte('Descárgalo completo', OTRA_VEZ, INSTALAR),
    SIGUE_FOTO,
  ],
  'Sin señal': imagen,
  'Se congela': (e) => [
    ...parte('Revisa tu internet', YOUTUBE, ROUTER,
      ['Si puedes, acerca el equipo al router. Pide que nadie más descargue ni vea videos mientras pruebas.', 'cerca']),
    ...parte('Limpia la aplicación y prueba', ...limpiar(e), PROBAR),
  ],
  'Pantalla negra': (e) => [
    ...parte('Descarta el canal', ['Sal del canal, entra a otro y espera 20 segundos. Así sabemos si es un solo canal o son todos.', 'canal']),
    ...aplicacion(e),
  ],
  'Imagen borrosa o pixelada': (e) => [
    ...parte('Revisa tu internet', YOUTUBE, ROUTER),
    ...parte('Ajusta la calidad y prueba',
      ['Si la aplicación te deja elegir la calidad, escoge *HD* o *FHD*.', 'reproductor', { titulo: 'Calidad', opciones: ['SD', 'HD', 'FHD'], elegir: 'HD' }],
      reiniciar(e), PROBAR),
  ],
  'Sin sonido': (e) => [
    ...parte('Descarta el televisor y el canal',
      ['Sube el volumen con el control del televisor y revisa que no esté en silencio 🔇.', 'volumen'],
      ['Prueba otro canal y luego un video de YouTube. Así sabemos si es un solo canal o es todo.', 'video']),
    ...(e === 'fire' ? parte('Ajusta el sonido del Fire TV',
      ...fireAjustes('Pantalla y sonido'),
      fireLista('Entra a *Audio*. Si ves *Dolby Digital Plus*, desactívalo. Si no lo ves, sigue con el otro paso.', 'Audio', ['Sonidos de navegación', 'Dolby Digital Plus: desactivado'], { 'Dolby Digital Plus: desactivado': 'si' }),
    ) : []),
    ...parte('Reinicia el equipo y prueba', reiniciar(e), PROBAR),
  ],
  'Sonido desfasado de la imagen': (e) => [...parte('Vuelve a cargar el canal', ['Sal del canal y vuelve a entrar. Muchas veces se acomoda solo.', 'canal']), ...aplicacion(e)],

  'Faltan canales': volverAEntrar,
  'Películas o series no abren': (e) => [...parte('Descarta la película', ['Prueba con otra película o serie. Así sabemos si es una sola o son todas.', 'canal']), ...volverAEntrar(e)],
  'Guía de programación vacía': (e) => [...parte('Corrige la hora', ...ponerHora(e)), ...parte('Vuelve a abrir la aplicación', CERRAR)],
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
        ['Oprime la casita 🏠 del control. Baja con la flecha hasta la fila donde están tus aplicaciones (YouTube, Netflix); en equipos anteriores ya quedas en ella. Después ve hacia la derecha hasta el final y fíjate si está la aplicación de TV.', 'fireFila'],
        ['Si al final de la fila hay un ícono de cuadritos, entra con el botón del centro: ahí salen todas. Si no lo hay, sigue con el otro paso.', 'apps'],
      ],
      box: [['En la pantalla de inicio busca *Aplicaciones* o *Mis aplicaciones*. Revisa toda la lista hasta el final.', 'apps']],
      otro: [['Busca la aplicación por su nombre en la lista de todas las aplicaciones.', 'apps']],
    }[e]),
    reiniciar(e), FOTO,
  ],
  'Error al instalar o actualizar la aplicación': (e) => [
    ...parte('Revisa tu internet', YOUTUBE), ...parte('Libera espacio', ...espacio(e)), ...parte('Reinicia e intenta otra vez', reiniciar(e)),
    ['Intenta instalar otra vez. Si vuelve a salir el error, tómale una foto y envíanosla.', 'foto'],
  ],

  'FlujoTV: error 500': () => OTRO_INTERNET,
  'FlujoTV: error 506': (e) => [...parte('Corrige la hora', ...ponerHora(e)), ...parte('Reinicia el internet y prueba', router('5 minutos'), PROBAR)],
  'FlujoTV: error 508': () => ENTRAR,
  'FlujoTV: error 509': (e) => [
    ...parte('Limpia la aplicación', ...limpiar(e)),
    ...parte('Comprueba', ['Vuelve a abrir la aplicación y mira si entra.', 'canal']),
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
  'Fire TV: no deja instalar aplicaciones': (e) => [...parte('Muéstranos el aviso', FOTO), ...parte('Libera espacio', ...espacio(e)), ...parte('Reinicia e intenta otra vez', reiniciar(e)), ['Intenta instalar otra vez y cuéntanos qué sale. No descargues programas de otras páginas.', 'chat', { texto: 'Ahora me sale…' }]],
  'Fire TV: pide cuenta de Amazon': () => [
    ['Mira el televisor: debe salir un código de letras y números. Déjalo ahí.', 'codigo'],
    ['En tu celular, conectado a internet, abre la página *amazon.com/code*', 'celular', { titulo: 'amazon.com/code', opciones: ['Escribe el código:', 'A B C 1 2 3'], marcas: {} }],
    ['Entra con tu cuenta de Amazon, la misma que usaste al instalar el Fire TV. Si no la recuerdas, avísanos.', 'celular', { titulo: 'Iniciar sesión', opciones: ['Tu correo de Amazon', 'Tu contraseña', 'Continuar'], marcas: { Continuar: 'si' } }],
    ['Escribe el código que sale en el televisor y oprime *Registrar dispositivo*.', 'celular', { titulo: 'amazon.com/code', opciones: ['A B C 1 2 3', 'Registrar dispositivo'], marcas: { 'Registrar dispositivo': 'si' } }],
    ['Espera 1 minuto. El Fire TV pasa solo a la pantalla de inicio. Por seguridad, no nos envíes tu contraseña de Amazon ni cierres esa cuenta en el Fire TV.', 'fireListo'],
  ],
  'Fire TV: no enciende o se queda en el logo': () => [
    ...parte('Descárgalo y conéctalo de nuevo',
      ['Desconecta el Fire TV de la corriente y también del televisor. Espera 5 minutos.', 'desenchufar', { equipo: 'fire', tiempo: '5 minutos', sigue: true }],
      ['Conéctalo al televisor en otra entrada HDMI, distinta a la de antes. Empújalo hasta el fondo.', 'puertos', { equipo: 'fire' }],
      CARGADOR),
    ...parte('Búscalo en el televisor', FUENTE),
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
    ...parte('Reinicia el Fire TV', reiniciar('fire')), ...parte('Libera espacio', ...fireAplicaciones),
    fireLista('Oprime *Borrar todas las memorias caché de las apps*. Así no pierdes tus cuentas ni tus datos. ¿No está aquí? Oprime *Atrás* ↩ una vez: en algunos equipos sale en la lista anterior. Si tampoco está, sáltate este paso y el que sigue.', 'Apps instaladas', ['Borrar todas las memorias caché…', APP, 'YouTube', 'Otra aplicación'], { 'Borrar todas las memorias caché…': 'si' }),
    fireConfirmar('¿Borrar todas las cachés?'),
    fireLista(sinUsarla('En la lista de *Administrar las apps instaladas* entra a'), 'Aplicación que no usas', OPCIONES_APP, { Desinstalar: 'si' }), ...parte('Comprueba', PROBAR),
  ],
  [CONTROL_FIRE]: controlFire,
  'Fire TV: el televisor no lo detecta': () => [
    ['Con el control del televisor (no el del Fire TV), oprime *Source*, *Input* o *Entrada*. Prueba cada opción *HDMI* y espera 10 segundos en cada una.', 'fuente'],
    ['Desconecta el Fire TV de la corriente y del televisor. Espera 1 minuto.', 'desenchufar', { equipo: 'fire', tiempo: '1 minuto', sigue: true }],
    ['Conéctalo directo al televisor, sin barra de sonido ni otro aparato en medio. Usa otra entrada HDMI y empújalo hasta el fondo.', 'puertos', { equipo: 'fire' }],
    CARGADOR, FUENTE,
    ['Si puedes, pruébalo en otro televisor y cuéntanos si ahí se ve.', 'chat', { texto: 'En el otro televisor sí se ve' }],
  ],

  'TV Box: no enciende o se queda en el logo': () => [
    ...parte('Revisa la corriente',
      ['Mira si el TV Box tiene una luz prendida y de qué color es.', 'luz'],
      ['Desconéctalo de la corriente y del televisor. Espera 5 minutos.', 'desenchufar', { equipo: 'box', tiempo: '5 minutos', sigue: true }],
      ['Conéctalo con su propio cargador a otro enchufe de la pared, uno que sepas que funciona.', 'pared', { equipo: 'box' }]),
    ...parte('Revisa la conexión al televisor',
      ['Conecta el cable HDMI en otra entrada del televisor. Empújalo hasta el fondo.', 'puertos', { equipo: 'box' }],
      FUENTE),
    ['Si sale el logo, espera 15 minutos sin desconectarlo. Luego cuéntanos qué ves y el color de la luz.', 'logo', { tiempo: '15 minutos' }],
  ],
  'TV Box: se reinicia o se calienta': () => [
    ['Desconecta el TV Box de la corriente y déjalo enfriar 30 minutos.', 'enfriar', { equipo: 'box', tiempo: '30 minutos' }],
    ['Ponlo en un lugar abierto, sin nada encima y lejos de otros aparatos que calienten.', 'aire'],
    ['Conéctalo con su propio cargador directo a un enchufe de la pared, no a una multitoma.', 'pared', { equipo: 'box', multitoma: true }],
    PROBAR_RATO,
  ],
  'TV Box: lento o sin espacio': () => [
    ...parte('Reinicia el TV Box', reiniciar('box')),
    ...parte('Libera espacio', ...espacio('box'), boxLista(LIMPIA_TV, APP, OPCIONES_APP, soloCache)),
    ...parte('Comprueba', PROBAR),
  ],
  'TV Box: el control no responde': () => [
    ...parte('Revisa las pilas y la señal', PILAS,
      ['Quita lo que esté delante del TV Box. Párate cerca y apunta el control directo hacia él.', 'apuntar'],
      ['Abre la cámara de tu celular, apúntale con el control y oprime un botón. Si en la pantalla ves una luz en la punta, el control sí envía señal. Los controles con micrófono pueden no mostrarla.', 'camara']),
    ...parte('Reinicia el TV Box', reiniciar('box'),
      ['Prueba otra vez el control, oprimiendo las flechas y el botón OK.', 'control', { tipo: 'box', boton: 'ok', nota: 'Flechas y OK' }]),
    ...parte('Sincroniza el control',
      ['Este paso es solo para controles con micrófono 🎤. Párate a 1 metro y deja oprimidos al mismo tiempo la casita 🏠 y *Atrás* ↩ hasta que titile la luz. Suéltalos y espera 1 minuto.', 'combo', { tipo: 'box', botones: ['atras', 'casa'], tiempo: 'Hasta que titile' }]),
    ...parte('Si todavía no responde',
      ['Si tienes un mouse de computador con cable, conéctalo al USB del TV Box: te sirve para manejarlo mientras tanto.', 'mouse'],
      ['Envíanos una foto del control y otra del TV Box. Con el modelo te decimos cómo se sincroniza o qué repuesto sirve.', 'fotoControl']),
  ],
  'TV Box: el televisor no lo detecta': () => [
    ['Mira si el TV Box tiene una luz prendida. Si no la tiene, conéctalo a otro enchufe.', 'luz'],
    ['Con el control del televisor (no el del TV Box), oprime *Source*, *Input* o *Entrada*. Prueba cada opción *HDMI* y espera 10 segundos en cada una.', 'fuente'],
    ['Desconecta el cable HDMI de los dos lados y vuelve a conectarlo hasta el fondo, en otra entrada del televisor.', 'puertos', { equipo: 'box' }],
    FUENTE,
    ['Si puedes, prueba con otro cable HDMI o en otro televisor, y cuéntanos si ahí se ve.', 'chat', { texto: 'En el otro televisor sí se ve' }],
  ],
  'TV Box: fecha y hora mal': () => [...parte('Corrige la hora', ...ponerHora('box')), ...parte('Reinicia el equipo y prueba', reiniciar('box'), PROBAR)],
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
    ...parte('Descarta el internet de la casa',
      ['Mira si tu celular navega con el wifi de la casa. Si tampoco puede, el problema es el internet y no el equipo.', 'celularWifi'],
      ROUTER, reiniciar(e)),
    ...parte('Conecta el equipo al wifi', ...({
      fire: [...fireAjustes('Red'), fireLista('Elige el nombre de tu wifi. Si tienes dos parecidos y el router está lejos, usa el que *no* dice 5G.', 'Red', ['MiCasa', 'MiCasa_5G', 'Vecino'], { MiCasa: 'si' })],
      box: [...boxAjustes('Red e Internet'), boxLista('Elige el nombre de tu wifi. Si tienes dos parecidos y el router está lejos, usa el que *no* dice 5G.', 'Red e Internet', ['MiCasa', 'MiCasa_5G', 'Vecino'], { MiCasa: 'si' })],
      otro: [otroLista('En los *Ajustes* del equipo entra a *Wifi* y elige el nombre de tu wifi. Si tienes dos parecidos y el router está lejos, usa el que *no* dice 5G.', 'Wifi', ['MiCasa', 'MiCasa_5G', 'Vecino'], { MiCasa: 'si' })],
    }[e])),
    ['Escribe la contraseña del wifi con cuidado: importan las mayúsculas y las minúsculas. Casi siempre está en una etiqueta debajo del router.', 'claveWifi'],
  ],
  'Internet lento o inestable': (e) => [
    ROUTER,
    ['Acerca el equipo al router, o quita lo que haya en medio. Pide que nadie más descargue ni vea videos mientras pruebas.', 'cerca'],
    YOUTUBE, reiniciar(e),
    ['Si YouTube también se queda cargando, llama a tu operador de internet y diles que revisen la velocidad.', 'llamar'],
  ],
  'Solo falla con un operador de internet': () => OTRO_INTERNET,
  Otra: (e) => [...volverAEntrar(e), ['Si sigue fallando, tómale una foto o un video corto a la pantalla y envíanoslo.', 'foto']],
}

// ── Cómo hacer algo que el cliente pregunta y que no es una falla ──
// Los títulos son los mismos de COMO en server/bot/mensajeCliente.js.
const AUTOMATICAS = 'Actualizaciones automáticas'
const PLAY = 'Actualizar apps automáticamente'
const menuPlay = (lista) => [
  lista('Abre la *Play Store* y toca tu foto o tu inicial, arriba a la derecha. Entra a *Ajustes*.', 'Play Store', ['Administrar apps', 'Pagos y suscripciones', 'Ajustes'], { Ajustes: 'si' }),
  lista(`Busca *${PLAY}*. En algunos equipos está dentro de *Preferencias de red*.`, 'Ajustes', ['Preferencias de red', PLAY], { [PLAY]: 'si' }),
  lista('Para quitarlas elige *No actualizar automáticamente*. Para tenerlas elige *Solo por wifi*.', PLAY, ['Solo por wifi', 'No actualizar automáticamente'], {}),
]
const COMO = {
  'Instalar una aplicación con Downloader': conDownloader,
  'Quitar o activar las actualizaciones automáticas': (e) => ({
    fire: [
      ...fireAjustes('Apps', 'Aplicaciones'),
      fireLista('Entra a *Appstore* con el botón del centro.', 'Apps', ['Appstore', ADMINISTRAR], { Appstore: 'si' }),
      fireLista(`Baja hasta *${AUTOMATICAS}*. Con el botón del centro la cambias: *Desactivado* las quita y *Activado* las pone.`, 'Appstore', [AUTOMATICAS, 'Notificaciones'], { [AUTOMATICAS]: 'si' }),
    ],
    box: menuPlay(boxLista),
    otro: menuPlay(otroLista),
  }[e]),
  // Los mismos menús de la falla, sin lo que solo sirve cuando algo no abre
  'Buscar actualizaciones': (e) => PASOS['Android desactualizado o no compatible'](e).slice(0, e === 'otro' ? 2 : 4),
  'Borrar la caché de la aplicación': (e) => [...limpiar(e), PROBAR],
  'Desinstalar una aplicación': espacio,
  'Conectar el equipo al wifi': (e) => PASOS['El equipo no conecta al wifi'](e).slice(3).map(([texto, escena, datos]) => [texto, escena, datos]),
  'Poner la hora correcta': ponerHora,
  'Reiniciar el equipo': (e) => [reiniciar(e), PROBAR],
}
export const comoHacer = Object.keys(COMO)
export const esComo = (tipo) => Object.hasOwn(COMO, tipo)

// Las que casi siempre se arreglan de este lado: se le dice que también lo miramos
const TAMBIEN_NOSOTROS = new Set(['Sin señal', 'Faltan canales', 'Películas o series no abren', 'Guía de programación vacía', 'Cuenta bloqueada', 'Límite de dispositivos', 'Aparece vencida estando al día', 'Fire TV: bloquea la aplicación'])
export const revisamosNosotros = (tipo) => TAMBIEN_NOSOTROS.has(tipo)

const equipoFijo = (tipo) => (tipo.startsWith('Fire TV:') ? 'fire' : tipo.startsWith('TV Box:') ? 'box' : null)
// `seccion` es la parte en la que va el paso; `inicia`, si es el primero de ella
export function pasosNivel1(tipo, equipo = 'fire', control = 'volumen') {
  let numero = 0
  let titulo = ''
  return (PASOS[tipo] || COMO[tipo] || PASOS.Otra)(equipoFijo(tipo) || equipo, control).map(([texto, escena, datos = {}, inicio]) => {
    if (inicio) { numero += 1; titulo = inicio }
    return { texto, escena, datos, inicia: !!inicio, seccion: numero ? { numero, titulo } : null }
  })
}
// Solo se pregunta por el equipo cuando los pasos cambian
export const dependeDelEquipo = (tipo) => new Set(EQUIPOS.map(([e]) => pasosNivel1(tipo, e).map(p => p.texto).join())).size > 1
export const conGuia = Object.keys(PASOS)

// ¿El paso deja algo a medias? (un menú abierto, el equipo desconectado). Ahí
// todavía no hay nada que probar.
const MENUS = new Set(['fireEntrada', 'fireCuadros', 'fireLista', 'fireConfirmar', 'fireSiete', 'tienda', 'downloader', 'boxInicio', 'boxLista', 'celular'])
export const quedaAMedias = (paso, siguiente) => !!siguiente && (!!paso.datos.sigue || (MENUS.has(paso.escena) && MENUS.has(siguiente.escena)))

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
