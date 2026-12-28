// Soporte básico (nivel 1): lo que el cliente puede hacer solo, para enviarlo
// por WhatsApp. Lo lee alguien con poca práctica: un gesto por paso, el nombre
// exacto de lo que ve y nada que le borre algo. Por eso no se incluye
// restablecer de fábrica ni combinaciones de botones (en el Fire TV, Derecha +
// Atrás lo borra todo). La guía para quien atiende está en
// server/utils/catalogoFallas.js (GUIA_FALLA).
export const EQUIPOS = [['fire', 'Fire TV'], ['box', 'TV Box'], ['otro', 'Celular u otro']]

const EL = { fire: 'el Fire TV', box: 'el TV Box', otro: 'el equipo' }
const reiniciar = (e) => (e === 'otro'
  ? 'Apaga el equipo por completo, espera 1 minuto y enciéndelo de nuevo.'
  : `Desconecta ${EL[e]} de la corriente, espera 1 minuto y conéctalo de nuevo. Dale unos 2 minutos para que encienda.`)
const ROUTER = 'Desconecta de la corriente el router (el aparato del internet), espera 1 minuto y conéctalo de nuevo. Dale unos 3 minutos, hasta que las luces queden fijas.'
const YOUTUBE = 'Abre YouTube en ese mismo equipo y pon un video. Fíjate si carga bien.'
const PROBAR = 'Abre la aplicación de TV y prueba un canal.'
const FOTO = 'Tómale una foto a lo que sale en la pantalla y envíanosla por aquí.'
const NO_BORRES = 'No borres la aplicación: volver a instalarla es más demorado.'
const CERRAR = 'Cierra la aplicación por completo, que no quede abierta atrás, y vuelve a abrirla.'

const limpiar = (e) => ({
  fire: [
    'Oprime la casita 🏠 del control. Entra a *Configuración* (la tuerca ⚙️) y luego a *Aplicaciones*.',
    'Entra a *Administrar aplicaciones instaladas* y elige la aplicación de TV.',
    'Oprime *Forzar detención* y después *Borrar caché*. No oprimas *Borrar datos*, porque te sacaría de tu cuenta.',
  ],
  box: [
    'En la pantalla de inicio entra a *Ajustes* (la tuerca ⚙️) y luego a *Aplicaciones*.',
    'Elige la aplicación de TV. Si no la ves, entra a *Ver todas las aplicaciones*.',
    'Oprime *Forzar detención* y después *Borrar caché*. No oprimas *Borrar datos*, porque te sacaría de tu cuenta.',
  ],
  otro: [CERRAR],
}[e])

const zona = 'la del lugar donde vives (en Colombia es *Bogotá*)'
const ponerHora = (e) => ({
  fire: [
    'Oprime la casita 🏠 del control. Entra a *Configuración* (la tuerca ⚙️), luego a *Preferencias* y después a *Zona horaria*.',
    `Elige ${zona}. La hora se corrige sola.`,
  ],
  box: [
    'Entra a *Ajustes* (la tuerca ⚙️), luego a *Preferencias del dispositivo* y después a *Fecha y hora*. En algunos equipos está dentro de *Sistema*.',
    'Activa *Fecha y hora automáticas*. También puede llamarse *Usar la hora de la red*.',
    `Entra a *Zona horaria* y elige ${zona}.`,
  ],
  otro: [
    'Entra a los *Ajustes* del equipo y busca *Fecha y hora*.',
    `Activa la opción automática y revisa que la zona horaria sea ${zona}.`,
  ],
}[e])

const ENTRAR = [
  'Busca el mensaje donde te enviamos tu usuario y tu contraseña.',
  'Escríbelos de nuevo, despacio, tal como están y sin dejar espacios al final.',
  'Revisa lo que más se confunde: el número 0 con la letra O, la l minúscula con la I mayúscula y el número 5 con la letra S.',
]
const OTRO_INTERNET = [
  'Comparte internet desde tu celular: en los ajustes del celular busca *Zona wifi* o *Punto de acceso* y actívala.',
  'En el equipo donde ves TV, entra a los ajustes de wifi y conéctate a la red de tu celular.',
  `${PROBAR} Hazlo solo un momento, porque gasta los datos del celular.`,
  'Cuéntanos si así funcionó y qué operador de internet tienes en casa (Claro, Movistar, Tigo u otro).',
]
const volverAEntrar = (e) => [CERRAR, reiniciar(e), ROUTER, PROBAR]
const imagen = (e) => [YOUTUBE, ROUTER, reiniciar(e), PROBAR]
const aplicacion = (e) => [...limpiar(e), reiniciar(e), PROBAR]

const pilas = 'Cámbiale las pilas al control por unas nuevas. Fíjate que el + y el – queden como muestra el dibujo de adentro.'
const PASOS = {
  'Sin señal': imagen,
  'Se congela': (e) => [
    YOUTUBE, ROUTER,
    'Si puedes, acerca el equipo al router y pide que nadie más descargue ni vea videos mientras pruebas.',
    ...limpiar(e), PROBAR,
  ],
  'Pantalla negra': (e) => [
    'Sal del canal, entra a otro y espera 20 segundos. Así sabemos si es un solo canal o son todos.',
    ...aplicacion(e),
  ],
  'Imagen borrosa o pixelada': (e) => [YOUTUBE, ROUTER, 'Si la aplicación te deja elegir la calidad, escoge *HD* o *FHD*.', reiniciar(e), PROBAR],
  'Sin sonido': (e) => [
    'Sube el volumen con el control del televisor y revisa que no esté en silencio 🔇.',
    'Prueba otro canal y luego un video de YouTube. Así sabemos si es un solo canal o es todo.',
    ...(e === 'fire' ? ['Oprime la casita 🏠. Entra a *Configuración* (la tuerca ⚙️), luego a *Pantalla y sonidos* y después a *Audio*. Si ves *Dolby Digital Plus*, desactívalo.'] : []),
    reiniciar(e), PROBAR,
  ],
  'Sonido desfasado de la imagen': (e) => ['Sal del canal y vuelve a entrar. Muchas veces se acomoda solo.', ...aplicacion(e)],

  'Faltan canales': volverAEntrar,
  'Películas o series no abren': (e) => ['Prueba con otra película o serie. Así sabemos si es una sola o son todas.', ...volverAEntrar(e)],
  'Guía de programación vacía': (e) => [...ponerHora(e), CERRAR],
  'Audio o subtítulos en otro idioma': () => [
    'Pon la película o el canal y oprime el botón del centro del control (OK) para que salga el menú.',
    'Busca un ícono de audio, de subtítulos (CC) o una tuerca ⚙️.',
    'En *Audio* elige *Español* o *Latino*. En *Subtítulos* elige *Desactivado* si no los quieres.',
    'Si no aparece español, dinos el nombre de la película o del canal.',
  ],

  'Clave o acceso': () => ENTRAR,
  'Cuenta bloqueada': () => [
    'No sigas intentando entrar por ahora: cada intento fallido puede alargar el bloqueo.',
    CERRAR.replace(' y vuelve a abrirla', ''),
    FOTO,
  ],
  'Límite de dispositivos': (e) => [
    'Revisa si la aplicación está abierta en otro televisor, celular o equipo.',
    'Ciérrala por completo donde no la estés usando.',
    'Espera 5 minutos.', reiniciar(e), PROBAR,
  ],
  'Aparece vencida estando al día': (e) => [CERRAR, reiniciar(e), PROBAR, 'Si sigue saliendo vencida, tómale una foto al aviso y envíanosla.'],
  'Pide iniciar sesión de nuevo': () => [...ENTRAR, PROBAR],

  'La aplicación no abre': aplicacion,
  'La aplicación se cierra sola': aplicacion,
  'La aplicación pide actualizar': (e) => [
    'Si el aviso sale dentro de la aplicación, oprime *Actualizar* y espera a que termine, sin apagar el equipo.',
    'Si no avanza, revisa el internet: abre YouTube y pon un video.', reiniciar(e),
    'No descargues la aplicación de otras páginas. Si sigue pidiendo actualizar, envíanos una foto del aviso.',
  ],
  'La aplicación ya no aparece': (e) => ({
    fire: ['Oprime la casita 🏠 del control y entra a *Tus aplicaciones y canales* (el ícono de los cuadritos).', 'Baja hasta el final de la lista y busca la aplicación de TV.', reiniciar(e), FOTO],
    box: ['En la pantalla de inicio busca *Aplicaciones* o *Mis aplicaciones* y revisa toda la lista.', reiniciar(e), FOTO],
    otro: ['Busca la aplicación por su nombre en la lista de todas las aplicaciones.', reiniciar(e), FOTO],
  }[e]),
  'Error al instalar o actualizar la aplicación': (e) => [
    YOUTUBE, reiniciar(e),
    'Borra una o dos aplicaciones que ya no uses, para liberar espacio.',
    'Intenta instalar otra vez. Si vuelve a salir el error, tómale una foto y envíanosla.',
  ],

  'FlujoTV: error 500': () => OTRO_INTERNET,
  'FlujoTV: error 506': (e) => [...ponerHora(e), 'Desconecta de la corriente el router (el aparato del internet), espera 5 minutos y conéctalo de nuevo.', PROBAR],
  'FlujoTV: error 508': () => ENTRAR,
  'FlujoTV: error 509': (e) => [...limpiar(e), 'Vuelve a abrir la aplicación.', 'Si sale otra vez el error, puede que tengas una versión anterior. Avísanos y te ayudamos a instalar la última.'],
  'FlujoTV: error 513': () => ENTRAR,
  'FlujoTV: Time Out': (e) => [YOUTUBE, ROUTER, reiniciar(e), PROBAR],

  'Fire TV: bloquea la aplicación': (e) => [FOTO, NO_BORRES, reiniciar(e), PROBAR],
  'Fire TV: no deja instalar aplicaciones': (e) => [FOTO, reiniciar(e), 'Borra una o dos aplicaciones que ya no uses, para liberar espacio.', 'Intenta instalar otra vez y cuéntanos qué sale.'],
  'Fire TV: pide cuenta de Amazon': () => [
    'Mira el televisor: debe salir un código de letras y números. Déjalo ahí.',
    'En tu celular, conectado a internet, abre la página *amazon.com/code*',
    'Entra con tu cuenta de Amazon, la misma que usaste al instalar el Fire TV. Si no la recuerdas, avísanos.',
    'Escribe el código que sale en el televisor y oprime *Registrar dispositivo*.',
    'Espera 1 minuto. El Fire TV pasa solo a la pantalla de inicio.',
    'Por seguridad, no nos envíes tu contraseña de Amazon ni cierres esa cuenta en el Fire TV.',
  ],
  'Fire TV: no enciende o se queda en el logo': () => [
    'Desconecta el Fire TV de la corriente y también del televisor. Espera 5 minutos.',
    'Conéctalo al televisor en otra entrada HDMI, distinta a la de antes.',
    'Conecta el cable a un enchufe de la pared con su propio cargador. No uses la entrada USB del televisor, porque no le da suficiente energía.',
    'Con el control del televisor, oprime *Source*, *Input* o *Entrada* y elige el HDMI donde lo conectaste.',
    'Si sale el logo, déjalo quieto 25 minutos, sin desconectarlo.',
    'Si nada cambia, prueba con otro cable y otro cargador de celular.',
  ],
  'Fire TV: se reinicia o se calienta': () => [
    'Desconecta el Fire TV de la corriente y déjalo enfriar 30 minutos.',
    'Conéctalo a un enchufe de la pared con su propio cargador. No uses la entrada USB del televisor.',
    'Déjalo donde le entre aire. Si trae el cable corto HDMI, úsalo para que no quede pegado al televisor.',
    'Enciéndelo y úsalo unos 15 minutos para ver si vuelve a pasar.',
  ],
  'Fire TV: lento o sin espacio': () => [
    reiniciar('fire'),
    'Oprime la casita 🏠. Entra a *Configuración* (la tuerca ⚙️), luego a *Aplicaciones* y después a *Administrar aplicaciones instaladas*.',
    'Elige una aplicación que ya no uses y oprime *Desinstalar*. Repítelo con las que no uses, pero no borres la aplicación de TV.',
    'Entra a la aplicación de TV y oprime *Borrar caché*. No oprimas *Borrar datos*, porque te sacaría de tu cuenta.',
    PROBAR,
  ],
  'Fire TV: el control no responde': () => [
    pilas,
    'Párate cerca del televisor y deja oprimida la casita 🏠 durante 10 segundos, sin soltarla. Mira si ya responde.',
    'Si no responde, sácale las pilas al control y desconecta el Fire TV de la corriente. Espera 1 minuto.',
    'Conecta el Fire TV y espera a que salga la imagen en el televisor. Si dice que no encuentra el control, es normal.',
    'Ponle las pilas al control y deja oprimida la casita 🏠 otros 10 segundos.',
    'Si sigue igual, descarga en tu celular la aplicación *Amazon Fire TV*. Con el celular en el mismo wifi, te sirve de control mientras tanto.',
  ],
  'Fire TV: el televisor no lo detecta': () => [
    'Con el control del televisor (no el del Fire TV), oprime *Source*, *Input* o *Entrada*. Prueba cada opción *HDMI* y espera 10 segundos en cada una.',
    'Desconecta el Fire TV del televisor y de la corriente. Espera 1 minuto.',
    'Conéctalo en otra entrada HDMI y empújalo hasta el fondo.',
    'Conecta el cable a un enchufe de la pared con su propio cargador, no al USB del televisor.',
    'Vuelve a elegir ese HDMI con el control del televisor.',
    'Si puedes, pruébalo en otro televisor y cuéntanos si ahí se ve.',
  ],

  'TV Box: no enciende o se queda en el logo': () => [
    'Mira si el TV Box tiene una luz prendida y de qué color es.',
    'Desconéctalo de la corriente y del televisor. Espera 5 minutos.',
    'Conéctalo con su propio cargador a otro enchufe de la pared, uno que sepas que funciona.',
    'Conecta el cable HDMI en otra entrada del televisor.',
    'Con el control del televisor, oprime *Source*, *Input* o *Entrada* y elige ese HDMI.',
    'Si sale el logo, espera 15 minutos sin desconectarlo. Luego cuéntanos qué ves y el color de la luz.',
  ],
  'TV Box: se reinicia o se calienta': () => [
    'Desconecta el TV Box de la corriente y déjalo enfriar 30 minutos.',
    'Ponlo en un lugar abierto, sin nada encima y lejos de otros aparatos que calienten.',
    'Conéctalo con su propio cargador a un enchufe de la pared, no a una multitoma.',
    'Enciéndelo y úsalo unos 15 minutos para ver si vuelve a pasar.',
  ],
  'TV Box: lento o sin espacio': () => [
    reiniciar('box'),
    'Entra a *Ajustes* (la tuerca ⚙️) y luego a *Aplicaciones*.',
    'Elige una aplicación que ya no uses y oprime *Desinstalar*. Repítelo con las que no uses, pero no borres la aplicación de TV.',
    'Entra a la aplicación de TV y oprime *Borrar caché*. No oprimas *Borrar datos*, porque te sacaría de tu cuenta.',
    PROBAR,
  ],
  'TV Box: el control no responde': () => [
    pilas,
    'Quita lo que esté delante del TV Box. Párate cerca y apunta el control directo hacia él.',
    reiniciar('box'),
    'Prueba otra vez el control, oprimiendo las flechas y el botón OK.',
    'Si tienes un mouse de computador con cable, conéctalo al USB del TV Box: te sirve para manejarlo mientras tanto.',
    'Si sigue igual, envíanos una foto del control y otra del TV Box para decirte cómo volver a conectarlos.',
  ],
  'TV Box: el televisor no lo detecta': () => [
    'Mira si el TV Box tiene una luz prendida. Si no la tiene, conéctalo a otro enchufe.',
    'Con el control del televisor (no el del TV Box), oprime *Source*, *Input* o *Entrada*. Prueba cada opción *HDMI* y espera 10 segundos en cada una.',
    'Desconecta el cable HDMI de los dos lados y vuelve a conectarlo hasta el fondo, en otra entrada del televisor.',
    'Vuelve a elegir ese HDMI con el control del televisor.',
    'Si puedes, prueba con otro cable HDMI o en otro televisor, y cuéntanos si ahí se ve.',
  ],
  'TV Box: fecha y hora mal': () => [...ponerHora('box'), reiniciar('box'), PROBAR],
  'Android desactualizado o no compatible': (e) => [
    ...(e === 'fire'
      ? ['Oprime la casita 🏠. Entra a *Configuración* (la tuerca ⚙️), luego a *Mi Fire TV* y después a *Acerca de*.', 'Oprime *Buscar actualizaciones*. Si aparece una, instálala.']
      : ['Entra a los *Ajustes* del equipo y busca *Actualización del sistema*. Puede estar dentro de *Sistema* o de *Información*.', 'Si aparece una actualización, instálala.']),
    'No apagues el equipo mientras se actualiza. Puede tardar varios minutos.', PROBAR,
    'Si no hay actualizaciones, envíanos una foto de esa pantalla para decirte si el equipo sirve.',
  ],

  'El equipo no conecta al wifi': (e) => [
    'Mira si tu celular navega con el wifi de la casa. Si tampoco puede, el problema es el internet.',
    ROUTER, reiniciar(e),
    ({
      fire: 'Oprime la casita 🏠. Entra a *Configuración* (la tuerca ⚙️) y luego a *Red*. Elige el nombre de tu wifi.',
      box: 'Entra a *Ajustes* (la tuerca ⚙️) y luego a *Red e Internet*. Elige el nombre de tu wifi.',
      otro: 'Entra a los *Ajustes* del equipo, luego a *Wifi*, y elige el nombre de tu wifi.',
    })[e],
    'Escribe la contraseña del wifi con cuidado: importan las mayúsculas y las minúsculas.',
    'Si tienes dos redes con nombre parecido y el router está lejos, usa la que *no* dice 5G.',
  ],
  'Internet lento o inestable': (e) => [
    ROUTER,
    'Acerca el equipo al router, o quita lo que haya en medio.',
    'Pide que nadie más descargue ni vea videos mientras pruebas.',
    YOUTUBE, reiniciar(e),
    'Si YouTube también se queda cargando, llama a tu operador de internet y diles que revisen la velocidad.',
  ],
  'Solo falla con un operador de internet': () => OTRO_INTERNET,
  Otra: (e) => [CERRAR, reiniciar(e), ROUTER, PROBAR, 'Si sigue fallando, tómale una foto o un video corto a la pantalla y envíanoslo.'],
}

// Las que casi siempre se arreglan de este lado: se le dice que también lo miramos
const TAMBIEN_NOSOTROS = new Set(['Sin señal', 'Faltan canales', 'Películas o series no abren', 'Guía de programación vacía', 'Cuenta bloqueada', 'Límite de dispositivos', 'Aparece vencida estando al día', 'Fire TV: bloquea la aplicación'])
export const revisamosNosotros = (tipo) => TAMBIEN_NOSOTROS.has(tipo)

const equipoFijo = (tipo) => (tipo.startsWith('Fire TV:') ? 'fire' : tipo.startsWith('TV Box:') ? 'box' : null)
export const pasosNivel1 = (tipo, equipo = 'fire') => (PASOS[tipo] || PASOS.Otra)(equipoFijo(tipo) || equipo)
// Solo se pregunta por el equipo cuando los pasos cambian
export const dependeDelEquipo = (tipo) => new Set(EQUIPOS.map(([e]) => pasosNivel1(tipo, e).join())).size > 1
export const conGuia = Object.keys(PASOS)
