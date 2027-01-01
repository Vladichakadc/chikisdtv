// Opciones de Fallas y Soporte: qué pasó, cuál fue la causa y qué se hizo.
// Los textos quedan guardados en cada falla: se pueden agregar, pero al cambiar
// uno hay que migrar las registradas.

// Lo que puede reportar un cliente. `delCliente`: es del equipo o del internet
// de una persona, no de la cuenta. Cada tipo tiene su frase para WhatsApp en
// client: fallas/mensajes.js. `afectaCuenta`: aunque suele ser de una persona,
// también le puede pasar a toda la cuenta.
const GRUPOS_FALLA = [
  { grupo: 'Señal e imagen', tipos: [
    'Sin señal',
    'Se congela',
    'Pantalla negra',
    'Imagen borrosa o pixelada',
    'Sin sonido',
    'Sonido desfasado de la imagen',
  ] },
  { grupo: 'Canales y contenido', tipos: [
    'Faltan canales',
    'Películas o series no abren',
    'Guía de programación vacía',
    'Audio o subtítulos en otro idioma',
  ] },
  { grupo: 'Acceso y cuenta', tipos: [
    'Clave o acceso',
    'Cuenta bloqueada',
    'Límite de dispositivos',
    'Aparece vencida estando al día',
    'Pide iniciar sesión de nuevo',
  ] },
  { grupo: 'Aplicación', tipos: [
    'La aplicación no abre',
    'La aplicación se cierra sola',
    'La aplicación pide actualizar',
    'La aplicación ya no aparece',
    'Error al instalar o actualizar la aplicación',
  ] },
  { grupo: 'Errores de FlujoTV', delCliente: true, afectaCuenta: true, tipos: [
    'FlujoTV: error 500',
    'FlujoTV: error 506',
    'FlujoTV: error 508',
    'FlujoTV: error 509',
    'FlujoTV: error 513',
    'FlujoTV: Time Out',
  ] },
  { grupo: 'Fire TV', delCliente: true, tipos: [
    'Fire TV: bloquea la aplicación',
    'Fire TV: no deja instalar aplicaciones',
    'Fire TV: pide cuenta de Amazon',
    'Fire TV: no enciende o se queda en el logo',
    'Fire TV: se reinicia o se calienta',
    'Fire TV: lento o sin espacio',
    'Fire TV: el control no responde',
    'Fire TV: el televisor no lo detecta',
  ] },
  { grupo: 'Instalación con Downloader', delCliente: true, tipos: [
    'Downloader: no aparece en la tienda',
    'Downloader: sin permiso para instalar',
    'Downloader: el código no abre o no descarga',
    'Downloader: dice aplicación no instalada',
    'Downloader: error al analizar el paquete',
  ] },
  { grupo: 'TV Box y Android', delCliente: true, tipos: [
    'TV Box: no enciende o se queda en el logo',
    'TV Box: se reinicia o se calienta',
    'TV Box: lento o sin espacio',
    'TV Box: el control no responde',
    'TV Box: el televisor no lo detecta',
    'TV Box: fecha y hora mal',
    'Android desactualizado o no compatible',
  ] },
  { grupo: 'Internet del cliente', delCliente: true, tipos: [
    'El equipo no conecta al wifi',
    'Internet lento o inestable',
    'Solo falla con un operador de internet',
  ] },
  { grupo: 'Otra', tipos: [
    'Otra',
  ] },
];

// `origen` de la causa:
//   cuenta   cuenta contra la cuenta padre (hay que reclamarle al proveedor)
//   nuestra  la responsabilidad fue del negocio
//   tercero  Amazon o el operador de internet bloquean el servicio
//   cliente  su equipo, su internet o lo que hizo; no se relaciona con su baja
// `afectaCuenta`: aunque lo haga un cliente, puede tumbar la cuenta completa.
const GRUPOS_CAUSA = [
  { grupo: 'Proveedor y cuenta padre', origen: 'cuenta', causas: [
    'Proveedor o cuenta padre',
    'Servidor del proveedor caído',
    'Proveedor saturado en hora pico',
    'Canal o contenido retirado por el proveedor',
    'Guía, audio o imagen mal cargados por el proveedor',
    'Cuenta padre vencida',
    'Cuenta padre bloqueada',
    'Clave cambiada en la cuenta padre',
  ] },
  { grupo: 'Aplicación', origen: 'cuenta', causas: [
    'Clave o aplicación',
    'Versión de la aplicación con errores',
    'Conflicto al entrar a la aplicación',
  ] },
  { grupo: 'Gestión nuestra', origen: 'nuestra', causas: [
    'Renovación sin registrar',
    'Clave enviada con error',
    'Código de Downloader enviado con error',
    'Aplicación mal instalada o configurada',
    'Equipo vendido con defecto',
  ] },
  { grupo: 'Bloqueos de terceros', origen: 'tercero', causas: [
    'Amazon bloqueó la aplicación',
    'Modelo de Fire TV que no acepta la aplicación',
    'Error del Fire TV en la lista de permisos',
    'El operador de internet bloquea el servicio',
  ] },
  { grupo: 'Cliente: cuenta de FlujoTV', origen: 'cliente', afectaCuenta: true, causas: [
    'Cliente deshabilitó la cuenta de FlujoTV',
    'Cliente cambió la clave de FlujoTV',
    'Cliente cerró la sesión de FlujoTV',
    'Cliente entró con otra cuenta de FlujoTV',
    'Cliente compartió la cuenta con otras personas',
  ] },
  { grupo: 'Cliente: cuenta de Amazon', origen: 'cliente', causas: [
    'Cliente deshabilitó la cuenta de Amazon',
    'Cliente cambió la cuenta o la clave de Amazon',
  ] },
  { grupo: 'Cliente: mala manipulación', origen: 'cliente', causas: [
    'Mala manipulación del equipo',
    'Cliente borró la aplicación',
    'Cliente borró los datos de la aplicación',
    'Cliente restableció el equipo de fábrica',
    'Cliente cambió la configuración',
    'Cliente instaló otras aplicaciones',
    'Cliente activó un PIN o control parental',
    'Equipo golpeado o mojado',
    'Equipo desconectado o sin corriente',
  ] },
  { grupo: 'Cliente: instalación con Downloader', origen: 'cliente', causas: [
    'Permiso para instalar desactivado',
    'Código de Downloader mal escrito',
    'Descarga incompleta o dañada',
    'Versión anterior de la aplicación instalada',
  ] },
  { grupo: 'Uso del cliente', origen: 'cliente', causas: [
    'Clave mal escrita',
    'Más dispositivos de los permitidos',
    'Aplicación borrada o sin actualizar',
    'Televisor en la entrada equivocada',
    'Servicio vencido por falta de pago',
    'Cliente usa el servicio en otro equipo',
    'VPN activada por el cliente',
    'Cliente no siguió las instrucciones',
  ] },
  { grupo: 'Equipo del cliente', origen: 'cliente', causas: [
    'Equipo del cliente',
    'Equipo dañado o muy viejo',
    'Memoria llena',
    'Equipo recalentado',
    'Cargador o cable de corriente dañado',
    'Cable o puerto HDMI dañado',
    'Control sin pilas o desvinculado',
    'Sistema del equipo desactualizado',
    'Fecha y hora mal configuradas',
  ] },
  { grupo: 'Internet del cliente', origen: 'cliente', causas: [
    'Internet del cliente',
    'Plan de internet lento',
    'Wifi lejos del equipo o con interferencia',
    'Clave del wifi cambiada',
    'Conflicto del router con la aplicación',
    'Cliente cambió de operador o de router',
    'Operador de internet sin servicio',
  ] },
  { grupo: 'Otra', origen: 'cuenta', causas: [
    'Otra',
  ] },
];

// Las causas más probables de cada falla, que se ofrecen primero
const CAUSAS_PROBABLES = {
  'Sin señal': ['Servidor del proveedor caído', 'Cuenta padre vencida', 'Cuenta padre bloqueada', 'Operador de internet sin servicio', 'El operador de internet bloquea el servicio', 'Servicio vencido por falta de pago'],
  'Se congela': ['Proveedor saturado en hora pico', 'Plan de internet lento', 'Wifi lejos del equipo o con interferencia', 'Memoria llena', 'Equipo dañado o muy viejo', 'VPN activada por el cliente'],
  'Pantalla negra': ['Servidor del proveedor caído', 'Versión de la aplicación con errores', 'Memoria llena', 'Cable o puerto HDMI dañado', 'Cliente cambió la configuración'],
  'Imagen borrosa o pixelada': ['Plan de internet lento', 'Wifi lejos del equipo o con interferencia', 'Proveedor saturado en hora pico', 'Guía, audio o imagen mal cargados por el proveedor'],
  'Sin sonido': ['Guía, audio o imagen mal cargados por el proveedor', 'Versión de la aplicación con errores', 'Cable o puerto HDMI dañado'],
  'Sonido desfasado de la imagen': ['Guía, audio o imagen mal cargados por el proveedor', 'Memoria llena', 'Equipo dañado o muy viejo'],
  'Faltan canales': ['Canal o contenido retirado por el proveedor', 'Servidor del proveedor caído', 'Aplicación borrada o sin actualizar', 'Cliente activó un PIN o control parental', 'Cliente cambió la configuración'],
  'Películas o series no abren': ['Canal o contenido retirado por el proveedor', 'Proveedor saturado en hora pico', 'Aplicación borrada o sin actualizar', 'Plan de internet lento', 'Cliente activó un PIN o control parental'],
  'Guía de programación vacía': ['Guía, audio o imagen mal cargados por el proveedor', 'Fecha y hora mal configuradas', 'Aplicación borrada o sin actualizar'],
  'Audio o subtítulos en otro idioma': ['Guía, audio o imagen mal cargados por el proveedor', 'Aplicación mal instalada o configurada', 'Cliente cambió la configuración'],
  'Clave o acceso': ['Clave cambiada en la cuenta padre', 'Clave mal escrita', 'Clave enviada con error', 'Cuenta padre vencida', 'Fecha y hora mal configuradas', 'Cliente cambió la clave de FlujoTV', 'Cliente entró con otra cuenta de FlujoTV', 'Servicio vencido por falta de pago'],
  'Cuenta bloqueada': ['Cuenta padre bloqueada', 'Cuenta padre vencida', 'Más dispositivos de los permitidos', 'Cliente deshabilitó la cuenta de FlujoTV', 'Cliente compartió la cuenta con otras personas'],
  'Límite de dispositivos': ['Más dispositivos de los permitidos', 'Proveedor o cuenta padre', 'Cliente compartió la cuenta con otras personas', 'Cliente usa el servicio en otro equipo'],
  'Aparece vencida estando al día': ['Renovación sin registrar', 'Cuenta padre vencida', 'Fecha y hora mal configuradas', 'Cliente entró con otra cuenta de FlujoTV'],
  'Pide iniciar sesión de nuevo': ['Cliente cerró la sesión de FlujoTV', 'Cliente borró los datos de la aplicación', 'Clave cambiada en la cuenta padre', 'Cliente cambió la clave de FlujoTV', 'Más dispositivos de los permitidos'],
  'La aplicación no abre': ['Versión de la aplicación con errores', 'Aplicación borrada o sin actualizar', 'Memoria llena', 'Sistema del equipo desactualizado', 'Cliente borró los datos de la aplicación'],
  'La aplicación se cierra sola': ['Memoria llena', 'Versión de la aplicación con errores', 'Aplicación borrada o sin actualizar', 'Equipo dañado o muy viejo', 'Cliente instaló otras aplicaciones'],
  'La aplicación pide actualizar': ['Aplicación borrada o sin actualizar', 'Versión de la aplicación con errores'],
  'La aplicación ya no aparece': ['Cliente borró la aplicación', 'Cliente restableció el equipo de fábrica', 'Cliente deshabilitó la cuenta de Amazon', 'Amazon bloqueó la aplicación'],
  'Error al instalar o actualizar la aplicación': ['Memoria llena', 'Sistema del equipo desactualizado', 'Amazon bloqueó la aplicación', 'Aplicación mal instalada o configurada'],
  'FlujoTV: error 500': ['El operador de internet bloquea el servicio'],
  'FlujoTV: error 506': ['Fecha y hora mal configuradas', 'Conflicto del router con la aplicación'],
  'FlujoTV: error 508': ['Clave mal escrita', 'Clave enviada con error', 'Clave cambiada en la cuenta padre', 'Cliente cambió la clave de FlujoTV'],
  'FlujoTV: error 509': ['Conflicto al entrar a la aplicación', 'Aplicación borrada o sin actualizar'],
  'FlujoTV: error 513': ['Clave mal escrita', 'Clave enviada con error', 'Clave cambiada en la cuenta padre', 'Cliente cambió la clave de FlujoTV'],
  'FlujoTV: Time Out': ['Internet del cliente', 'Conflicto del router con la aplicación', 'Operador de internet sin servicio', 'Servidor del proveedor caído'],
  'Fire TV: bloquea la aplicación': ['Amazon bloqueó la aplicación', 'Aplicación borrada o sin actualizar', 'Cliente cambió la configuración'],
  'Fire TV: no deja instalar aplicaciones': ['Modelo de Fire TV que no acepta la aplicación', 'Amazon bloqueó la aplicación', 'Memoria llena', 'Aplicación mal instalada o configurada', 'Cliente cambió la configuración'],
  'Fire TV: pide cuenta de Amazon': ['Cliente deshabilitó la cuenta de Amazon', 'Cliente cambió la cuenta o la clave de Amazon', 'Cliente restableció el equipo de fábrica', 'Aplicación mal instalada o configurada'],
  'Fire TV: no enciende o se queda en el logo': ['Cargador o cable de corriente dañado', 'Equipo dañado o muy viejo', 'Equipo vendido con defecto', 'Cable o puerto HDMI dañado', 'Equipo golpeado o mojado', 'Equipo desconectado o sin corriente'],
  'Fire TV: se reinicia o se calienta': ['Equipo recalentado', 'Cargador o cable de corriente dañado', 'Memoria llena', 'Equipo vendido con defecto'],
  'Fire TV: lento o sin espacio': ['Memoria llena', 'Equipo dañado o muy viejo', 'Sistema del equipo desactualizado', 'Cliente instaló otras aplicaciones'],
  'Fire TV: el control no responde': ['Control sin pilas o desvinculado', 'Equipo vendido con defecto', 'Mala manipulación del equipo'],
  'Fire TV: el televisor no lo detecta': ['Televisor en la entrada equivocada', 'Cable o puerto HDMI dañado', 'Cargador o cable de corriente dañado'],
  'Downloader: no aparece en la tienda': ['Modelo de Fire TV que no acepta la aplicación', 'Sistema del equipo desactualizado', 'Internet del cliente'],
  'Downloader: sin permiso para instalar': ['Permiso para instalar desactivado', 'Error del Fire TV en la lista de permisos', 'Sistema del equipo desactualizado', 'Modelo de Fire TV que no acepta la aplicación'],
  'Downloader: el código no abre o no descarga': ['Código de Downloader mal escrito', 'Código de Downloader enviado con error', 'Internet del cliente', 'Memoria llena', 'El operador de internet bloquea el servicio'],
  'Downloader: dice aplicación no instalada': ['Memoria llena', 'Versión anterior de la aplicación instalada', 'Amazon bloqueó la aplicación', 'Equipo dañado o muy viejo'],
  'Downloader: error al analizar el paquete': ['Descarga incompleta o dañada', 'Equipo dañado o muy viejo', 'Sistema del equipo desactualizado', 'Código de Downloader enviado con error'],
  'TV Box: no enciende o se queda en el logo': ['Cargador o cable de corriente dañado', 'Equipo dañado o muy viejo', 'Equipo vendido con defecto', 'Cable o puerto HDMI dañado', 'Equipo golpeado o mojado', 'Equipo desconectado o sin corriente'],
  'TV Box: se reinicia o se calienta': ['Equipo recalentado', 'Cargador o cable de corriente dañado', 'Memoria llena', 'Equipo vendido con defecto'],
  'TV Box: lento o sin espacio': ['Memoria llena', 'Equipo dañado o muy viejo', 'Sistema del equipo desactualizado', 'Cliente instaló otras aplicaciones'],
  'TV Box: el control no responde': ['Control sin pilas o desvinculado', 'Equipo vendido con defecto', 'Mala manipulación del equipo'],
  'TV Box: el televisor no lo detecta': ['Televisor en la entrada equivocada', 'Cable o puerto HDMI dañado', 'Cargador o cable de corriente dañado'],
  'TV Box: fecha y hora mal': ['Fecha y hora mal configuradas', 'Equipo dañado o muy viejo', 'Cliente cambió la configuración'],
  'Android desactualizado o no compatible': ['Sistema del equipo desactualizado', 'Equipo dañado o muy viejo'],
  'El equipo no conecta al wifi': ['Clave del wifi cambiada', 'Wifi lejos del equipo o con interferencia', 'Operador de internet sin servicio', 'Equipo dañado o muy viejo', 'Cliente cambió de operador o de router'],
  'Internet lento o inestable': ['Plan de internet lento', 'Wifi lejos del equipo o con interferencia', 'Operador de internet sin servicio'],
  'Solo falla con un operador de internet': ['El operador de internet bloquea el servicio', 'Operador de internet sin servicio', 'Cliente cambió de operador o de router'],
};

// Qué se hizo para arreglarla. Es una ayuda para escribir menos: también se
// acepta otro texto. `delCliente`: en el equipo o el internet de una persona.
const GRUPOS_SOLUCION = [
  { grupo: 'Cuenta y acceso', soluciones: [
    'Se envió la clave correcta',
    'Se cambió la clave de la cuenta',
    'Se inició sesión de nuevo',
    'Se cerró la sesión en otros equipos',
    'Se renovó la cuenta padre',
    'Se desbloqueó la cuenta padre',
    'Se pasó al cliente a otra cuenta padre',
    'Se registró la renovación',
    'Se reactivó al recibir el pago',
  ] },
  { grupo: 'Proveedor', soluciones: [
    'Se reportó al proveedor y lo corrigió',
    'El servicio volvió solo',
    'Se recomendó otro canal o contenido',
  ] },
  { grupo: 'Aplicación', soluciones: [
    'Se actualizó la aplicación',
    'Se instaló de nuevo la aplicación',
    'Se instaló otra versión de la aplicación',
    'Se borraron los datos de la aplicación',
    'Se corrigió la configuración de la aplicación',
    'Se cerró y se volvió a abrir la aplicación',
    'Se envió el código correcto de Downloader',
    'Se descargó de nuevo el archivo',
    'Se quitó la versión anterior y se instaló de nuevo',
  ] },
  { grupo: 'Cuenta de Amazon', delCliente: true, soluciones: [
    'Se registró de nuevo la cuenta de Amazon',
    'Se recuperó la clave de Amazon',
    'Se activó el permiso para instalar aplicaciones',
  ] },
  { grupo: 'Equipo', delCliente: true, soluciones: [
    'Se reinició el equipo',
    'Se liberó memoria',
    'Se actualizó el sistema del equipo',
    'Se corrigió la fecha y la hora',
    'Se configuró el equipo desde cero',
    'Se quitó el PIN o control parental',
    'Se cambiaron las pilas o se vinculó el control',
    'Se cambió el cargador o el cable',
    'Se cambió el cable o el puerto HDMI',
    'Se eligió la entrada correcta del televisor',
    'Se conectó bien el equipo',
    'Se dejó enfriar y se cambió de lugar',
    'Se cambió el equipo por garantía',
    'Se vendió un equipo nuevo',
    'Se recomendó cambiar de equipo',
  ] },
  { grupo: 'Internet', delCliente: true, soluciones: [
    'Se reinició el router',
    'Se conectó con la clave nueva del wifi',
    'Se acercó el equipo o se conectó por cable',
    'Se revisó la conexión a internet',
    'Se activó una VPN',
    'Se desactivó la VPN',
    'Se cambió de operador de internet',
    'El cliente lo resolvió con su operador',
    'Se recomendó un plan de internet más rápido',
  ] },
  { grupo: 'Atención al cliente', soluciones: [
    'Se le explicó al cliente cómo usarlo',
    'Se explicó el límite de dispositivos',
    'Se compensó con días de servicio',
  ] },
];

// Las soluciones más probables de cada causa, que se ofrecen primero
const SOLUCIONES_PROBABLES = {
  'Proveedor o cuenta padre': ['Se reportó al proveedor y lo corrigió', 'El servicio volvió solo', 'Se pasó al cliente a otra cuenta padre'],
  'Servidor del proveedor caído': ['Se reportó al proveedor y lo corrigió', 'El servicio volvió solo', 'Se pasó al cliente a otra cuenta padre', 'Se compensó con días de servicio'],
  'Proveedor saturado en hora pico': ['Se reportó al proveedor y lo corrigió', 'El servicio volvió solo', 'Se pasó al cliente a otra cuenta padre'],
  'Canal o contenido retirado por el proveedor': ['Se recomendó otro canal o contenido', 'Se reportó al proveedor y lo corrigió'],
  'Guía, audio o imagen mal cargados por el proveedor': ['Se reportó al proveedor y lo corrigió', 'El servicio volvió solo', 'Se recomendó otro canal o contenido'],
  'Cuenta padre vencida': ['Se renovó la cuenta padre', 'Se pasó al cliente a otra cuenta padre'],
  'Cuenta padre bloqueada': ['Se desbloqueó la cuenta padre', 'Se pasó al cliente a otra cuenta padre', 'Se reportó al proveedor y lo corrigió'],
  'Clave cambiada en la cuenta padre': ['Se envió la clave correcta', 'Se inició sesión de nuevo'],
  'Clave o aplicación': ['Se envió la clave correcta', 'Se inició sesión de nuevo', 'Se actualizó la aplicación', 'Se instaló de nuevo la aplicación'],
  'Versión de la aplicación con errores': ['Se actualizó la aplicación', 'Se instaló otra versión de la aplicación', 'Se borraron los datos de la aplicación'],
  'Renovación sin registrar': ['Se registró la renovación'],
  'Clave enviada con error': ['Se envió la clave correcta', 'Se inició sesión de nuevo'],
  'Código de Downloader enviado con error': ['Se envió el código correcto de Downloader', 'Se descargó de nuevo el archivo'],
  'Error del Fire TV en la lista de permisos': ['Se actualizó el sistema del equipo', 'Se reinició el equipo', 'Se activó el permiso para instalar aplicaciones'],
  'Permiso para instalar desactivado': ['Se activó el permiso para instalar aplicaciones'],
  'Código de Downloader mal escrito': ['Se envió el código correcto de Downloader', 'Se le explicó al cliente cómo usarlo'],
  'Descarga incompleta o dañada': ['Se descargó de nuevo el archivo', 'Se liberó memoria', 'Se reinició el router'],
  'Versión anterior de la aplicación instalada': ['Se quitó la versión anterior y se instaló de nuevo', 'Se inició sesión de nuevo'],
  'Aplicación mal instalada o configurada': ['Se corrigió la configuración de la aplicación', 'Se instaló de nuevo la aplicación'],
  'Equipo vendido con defecto': ['Se cambió el equipo por garantía', 'Se cambió el cargador o el cable'],
  'Amazon bloqueó la aplicación': ['Se instaló otra versión de la aplicación', 'Se vendió un equipo nuevo', 'Se recomendó cambiar de equipo'],
  'Modelo de Fire TV que no acepta la aplicación': ['Se vendió un equipo nuevo', 'Se recomendó cambiar de equipo', 'Se cambió el equipo por garantía'],
  'El operador de internet bloquea el servicio': ['Se cambió de operador de internet', 'Se activó una VPN', 'El cliente lo resolvió con su operador'],
  'Cliente deshabilitó la cuenta de FlujoTV': ['Se desbloqueó la cuenta padre', 'Se cambió la clave de la cuenta', 'Se inició sesión de nuevo'],
  'Cliente cambió la clave de FlujoTV': ['Se cambió la clave de la cuenta', 'Se envió la clave correcta', 'Se cerró la sesión en otros equipos'],
  'Cliente cerró la sesión de FlujoTV': ['Se inició sesión de nuevo', 'Se envió la clave correcta'],
  'Cliente entró con otra cuenta de FlujoTV': ['Se envió la clave correcta', 'Se inició sesión de nuevo'],
  'Cliente compartió la cuenta con otras personas': ['Se cerró la sesión en otros equipos', 'Se cambió la clave de la cuenta', 'Se explicó el límite de dispositivos'],
  'Cliente deshabilitó la cuenta de Amazon': ['Se registró de nuevo la cuenta de Amazon', 'Se instaló de nuevo la aplicación', 'Se configuró el equipo desde cero'],
  'Cliente cambió la cuenta o la clave de Amazon': ['Se recuperó la clave de Amazon', 'Se registró de nuevo la cuenta de Amazon'],
  'Mala manipulación del equipo': ['Se configuró el equipo desde cero', 'Se reinició el equipo', 'Se le explicó al cliente cómo usarlo', 'Se recomendó cambiar de equipo'],
  'Cliente borró la aplicación': ['Se instaló de nuevo la aplicación', 'Se inició sesión de nuevo'],
  'Cliente borró los datos de la aplicación': ['Se inició sesión de nuevo', 'Se corrigió la configuración de la aplicación'],
  'Cliente restableció el equipo de fábrica': ['Se configuró el equipo desde cero', 'Se registró de nuevo la cuenta de Amazon', 'Se instaló de nuevo la aplicación'],
  'Cliente cambió la configuración': ['Se corrigió la configuración de la aplicación', 'Se activó el permiso para instalar aplicaciones', 'Se configuró el equipo desde cero'],
  'Cliente instaló otras aplicaciones': ['Se liberó memoria', 'Se reinició el equipo'],
  'Cliente activó un PIN o control parental': ['Se quitó el PIN o control parental'],
  'Equipo golpeado o mojado': ['Se vendió un equipo nuevo', 'Se recomendó cambiar de equipo'],
  'Equipo desconectado o sin corriente': ['Se conectó bien el equipo', 'Se reinició el equipo'],
  'Clave mal escrita': ['Se envió la clave correcta', 'Se inició sesión de nuevo', 'Se le explicó al cliente cómo usarlo'],
  'Más dispositivos de los permitidos': ['Se cerró la sesión en otros equipos', 'Se explicó el límite de dispositivos'],
  'Aplicación borrada o sin actualizar': ['Se actualizó la aplicación', 'Se instaló de nuevo la aplicación'],
  'Televisor en la entrada equivocada': ['Se eligió la entrada correcta del televisor', 'Se le explicó al cliente cómo usarlo'],
  'Servicio vencido por falta de pago': ['Se reactivó al recibir el pago'],
  'Cliente usa el servicio en otro equipo': ['Se cerró la sesión en otros equipos', 'Se explicó el límite de dispositivos'],
  'VPN activada por el cliente': ['Se desactivó la VPN'],
  'Cliente no siguió las instrucciones': ['Se le explicó al cliente cómo usarlo'],
  'Equipo del cliente': ['Se reinició el equipo', 'Se liberó memoria', 'Se recomendó cambiar de equipo'],
  'Equipo dañado o muy viejo': ['Se vendió un equipo nuevo', 'Se recomendó cambiar de equipo'],
  'Memoria llena': ['Se liberó memoria', 'Se borraron los datos de la aplicación', 'Se reinició el equipo'],
  'Equipo recalentado': ['Se dejó enfriar y se cambió de lugar', 'Se reinició el equipo'],
  'Cargador o cable de corriente dañado': ['Se cambió el cargador o el cable'],
  'Cable o puerto HDMI dañado': ['Se cambió el cable o el puerto HDMI'],
  'Control sin pilas o desvinculado': ['Se cambiaron las pilas o se vinculó el control'],
  'Sistema del equipo desactualizado': ['Se actualizó el sistema del equipo', 'Se recomendó cambiar de equipo'],
  'Fecha y hora mal configuradas': ['Se corrigió la fecha y la hora'],
  'Conflicto al entrar a la aplicación': ['Se cerró y se volvió a abrir la aplicación', 'Se instaló de nuevo la aplicación'],
  'Conflicto del router con la aplicación': ['Se reinició el router'],
  'Internet del cliente': ['Se revisó la conexión a internet', 'Se reinició el router', 'Se acercó el equipo o se conectó por cable', 'El cliente lo resolvió con su operador'],
  'Plan de internet lento': ['Se recomendó un plan de internet más rápido', 'Se reinició el router', 'Se acercó el equipo o se conectó por cable'],
  'Wifi lejos del equipo o con interferencia': ['Se acercó el equipo o se conectó por cable', 'Se reinició el router'],
  'Clave del wifi cambiada': ['Se conectó con la clave nueva del wifi'],
  'Cliente cambió de operador o de router': ['Se conectó con la clave nueva del wifi', 'El cliente lo resolvió con su operador'],
  'Operador de internet sin servicio': ['El cliente lo resolvió con su operador', 'Se reinició el router'],
};

// Guía de quien atiende: qué suele ser, cómo distinguirlo y cuándo deja de ser
// un nivel 1. Se muestra al registrar la falla y la usa el asistente. Lo del
// control del Fire TV sale de la ayuda de Amazon.
const GUIA_FALLA = {
  'Sin señal': ['Pregunta si le pasa en un canal o en todos, y si YouTube carga bien.', 'Si YouTube falla, es su internet. Si YouTube va bien y fallan todos los canales, mira si otro cliente de la misma cuenta padre reporta lo mismo.', 'Escala al proveedor si falla más de un cliente de la cuenta.'],
  'Se congela': ['Pregunta a qué hora le pasa y si es en todos los canales.', 'Si YouTube también se detiene, es su internet. Si solo pasa en la noche o en partidos, puede ser saturación del proveedor.', 'Escala al proveedor si varios clientes de la cuenta lo reportan a la misma hora.'],
  'Pantalla negra': ['Pregunta si es un solo canal o todos.', 'Un solo canal: el problema es del canal y hay que reportarlo al proveedor. Todos: limpia la caché y reinicia el equipo.'],
  'Imagen borrosa o pixelada': ['Compara con YouTube: si también se ve borroso, su internet está lento.', 'Si solo pasa en la aplicación, sube la calidad del video o prueba otro canal. Hay canales que el proveedor solo entrega en calidad baja.'],
  'Sin sonido': ['Compara con YouTube: si tampoco suena, revisa el volumen del televisor y el audio del equipo.', 'Si solo un canal no suena, es del canal: repórtalo al proveedor.'],
  'Sonido desfasado de la imagen': ['Casi siempre se acomoda al salir del canal y volver a entrar.', 'Si pasa en todos los canales, limpia la caché y reinicia el equipo. Si es en uno solo, repórtalo al proveedor.'],
  'Faltan canales': ['Pide el nombre exacto de los canales que faltan.', 'Búscalos en otro equipo con la misma cuenta padre: si tampoco están, los quitó el proveedor. Si allá sí están, revisa la aplicación o un PIN parental en el equipo del cliente.'],
  'Películas o series no abren': ['Pide el título exacto y prueba otro. Si solo falla uno, repórtalo al proveedor.', 'Si fallan todos y los canales sí abren, puede ser saturación del proveedor o un internet lento.'],
  'Guía de programación vacía': ['La causa más común es la hora o la zona horaria mal puesta en el equipo.', 'Si la hora está bien, sal de la aplicación y ábrela de nuevo. Si a otros clientes tampoco les sale, repórtalo al proveedor.'],
  'Audio o subtítulos en otro idioma': ['Se cambia en el menú del reproductor, mientras se ve el video.', 'Si no aparece español, ese contenido no lo trae: díselo al cliente y no lo hagas repetir los pasos.'],
  'Clave o acceso': ['Revisa que los datos enviados sean los actuales de su cuenta padre. Si la clave cambió, reenvíale los datos.', 'Si están bien, pídele que los escriba despacio. Se confunden el 0 con la O, la l con la I y el 5 con la S.'],
  'Cuenta bloqueada': ['Dile que no siga intentando: cada intento fallido puede alargar el bloqueo.', 'No es algo que el cliente pueda resolver. Escala al proveedor con la foto del aviso.'],
  'Límite de dispositivos': ['Pregunta en cuántos equipos la tiene abierta y compáralo con las pantallas que paga.', 'Si está dentro de lo que paga, revisa cuántas pantallas tiene ocupadas su cuenta padre. Si usa más equipos, ofrécele otra pantalla.'],
  'Aparece vencida estando al día': ['Revisa la fecha de su pantalla en el Planificador y la de su cuenta padre.', 'Si las dos están vigentes, escala al proveedor con la foto del aviso. Si venció la cuenta padre, hay que renovarla.'],
  'Pide iniciar sesión de nuevo': ['Suele pasar cuando cambió la clave de la cuenta padre o cuando el cliente borró los datos de la aplicación.', 'Reenvíale los datos actuales. Si vuelve a salirse, pregunta si alguien más usa esa cuenta.'],
  'La aplicación no abre': ['Limpia la caché y reinicia. No pidas borrar datos: cierra la sesión.', 'Si sigue igual, revisa el espacio libre del equipo y si la versión está al día.'],
  'La aplicación se cierra sola': ['Suele ser falta de espacio o de memoria en el equipo.', 'Limpia la caché y desinstala lo que no use. Si pasa apenas la abre, instala la última versión.'],
  'La aplicación pide actualizar': ['Actualiza desde el mismo aviso de la aplicación, nunca desde páginas de internet.', 'Si no avanza, revisa el espacio libre y guíalo para instalar la última versión.'],
  'La aplicación ya no aparece': ['Primero descarta que solo se haya movido de lugar en la pantalla de inicio.', 'Si no está en la lista de aplicaciones, hay que instalarla otra vez. En un Fire TV, pregunta si salió un aviso de Amazon: pudo haberla desactivado.'],
  'Error al instalar o actualizar la aplicación': ['Pide la foto del aviso: el texto dice si es espacio, permisos o versión.', 'Falta de espacio: desinstala lo que no use. Permisos: hay que permitir la instalación en los ajustes. Versión: el equipo puede ser muy antiguo.'],
  'Fire TV: bloquea la aplicación': ['Es una decisión de Amazon. Reiniciar o reinstalar no lo arregla, así que no hagas perder tiempo al cliente.', 'Con la foto del aviso, ofrécele otro equipo, como un TV Box.'],
  'Fire TV: no deja instalar aplicaciones': ['Pide la foto del aviso y el modelo del Fire TV.', 'Si es por espacio, libéralo. Si Amazon no permite instalar de fuera de su tienda en ese modelo, ofrécele otro equipo.'],
  'Fire TV: pide cuenta de Amazon': ['El Fire TV necesita una cuenta activa. Pregunta si la cerró, le cambió la clave o entró con otra.', 'Nunca le pidas la contraseña de Amazon. Guíalo con el código en amazon.com/code.'],
  'Fire TV: no enciende o se queda en el logo': ['Descarta primero el cargador, el enchufe y la entrada HDMI: la entrada USB del televisor no le da suficiente energía.', 'Si se queda en el logo más de 25 minutos con su cargador original, o no enciende con otro cable, revisa la garantía.'],
  'Fire TV: se reinicia o se calienta': ['Casi siempre es la energía: debe ir con su cargador a la pared, no al USB del televisor.', 'Si va bien conectado, con aire alrededor, y se sigue reiniciando, revisa la garantía.'],
  'Fire TV: lento o sin espacio': ['Reinicia y borra la caché de las aplicaciones. Así no se pierden cuentas ni datos.', 'Si sigue lento, desinstala lo que no use. No recomiendes restablecerlo de fábrica por WhatsApp: borra todo y pide la cuenta de Amazon.'],
  'Fire TV: el control no responde': ['Pide una foto del control: con volumen, solo con micrófono o sin micrófono. Cada modelo se reinicia distinto. Si el de solo micrófono no conecta, repite con los pasos de «Con volumen».', 'Si el control tiene luz, mira el color al oprimir un botón en el modo de diagnóstico (Retroceder ⏪ y flecha derecha 3 segundos, y luego ☰). Rojo lento: pilas. Rojo rápido: reiniciar el control. Naranja: sincronizarlo. Blanco o azul: reiniciar el Fire TV.', 'Cuidado: Atrás ↩ y flecha derecha, con el Fire TV encendido, lo restablece de fábrica. Por eso los pasos usan la flecha izquierda y el equipo desconectado.', 'Si después de reiniciarlo y sincronizarlo con pilas nuevas no conecta, hay que cambiar el control. Mientras tanto puede usar la aplicación Amazon Fire TV en el celular.'],
  'Fire TV: el televisor no lo detecta': ['Primero prueba las entradas HDMI con el control del televisor.', 'Pruébalo en otro televisor: si allá se ve, el problema es la entrada HDMI del primero. Si tampoco se ve, es el equipo o su cargador.'],
  'Downloader: no aparece en la tienda': ['Pide el modelo: Configuración, Mi Fire TV, Acerca de. El Fire TV Stick 4K Select, el Stick HD de 2026 y el Stick 4K de 2026 (3.ª generación) usan Vega OS y no aceptan Downloader ni aplicaciones de fuera de la tienda.', 'Ningún ajuste cambia eso: no hagas repetir los pasos y ofrécele otro equipo. En los demás modelos, que busque la de AFTVnews, que es gratis: las que cobran son imitaciones.'],
  'Downloader: sin permiso para instalar': ['El menú para desarrolladores está escondido: sale al oprimir 7 veces el nombre del equipo en Acerca de. El permiso se le da solo a Downloader; no hace falta activar la depuración ADB.', 'Si Downloader no sale en la lista, fue un error de Amazon en Fire OS 7 y 8, corregido desde septiembre de 2026: que reinicie y busque actualizaciones.'],
  'Downloader: el código no abre o no descarga': ['Prueba tú el código antes de reenviarlo: en un navegador abre aftv.news/ seguido del código y mira a dónde lleva.', 'Si a ti te abre, es un número mal escrito o su internet. Si no te abre, envíale uno actual. Que nunca use códigos de otras páginas: pueden traer virus.'],
  'Downloader: dice aplicación no instalada': ['Casi siempre es falta de espacio, o que ya hay otra versión hecha por otra fuente. Pide la foto del aviso.', 'Que no desinstale una versión que todavía le funciona: puede que la nueva no entre y se quede sin ninguna. Al desinstalarla tendrá que iniciar sesión otra vez.', 'Si el aviso dice que Amazon la bloqueó, usa la falla «Fire TV: bloquea la aplicación»: repetir la instalación no lo arregla.'],
  'Downloader: error al analizar el paquete': ['El archivo se bajó incompleto o no sirve para ese equipo. Primero que lo borre y lo descargue otra vez.', 'Si vuelve a salir, el equipo tiene un sistema muy antiguo para esa aplicación: pide la versión que sale en Acerca de.'],
  'TV Box: no enciende o se queda en el logo': ['Pregunta si prende la luz. Sin luz: cargador o enchufe. Con luz y sin imagen: cable HDMI o entrada del televisor.', 'Si se queda en el logo más de 15 minutos con su cargador, hay que revisar el equipo o la garantía.'],
  'TV Box: se reinicia o se calienta': ['Revisa que use su propio cargador, directo a la pared, y que tenga aire alrededor.', 'Si se reinicia estando frío y bien conectado, revisa la garantía.'],
  'TV Box: lento o sin espacio': ['Reinicia, desinstala lo que no use y borra la caché de la aplicación.', 'Si sigue lento con espacio libre, el equipo se quedó corto: ofrécele uno más nuevo.'],
  'TV Box: el control no responde': ['Pregunta si el control tiene micrófono. Sin micrófono suele ser infrarrojo: necesita pilas y línea directa al equipo, y no se sincroniza.', 'Con micrófono suele ser Bluetooth: se sincroniza con Casa y Atrás a la vez. Algunas marcas usan otros botones; con la foto busca el modelo.', 'Si en la cámara del celular no se ve la luz de un control sin micrófono, con pilas nuevas, hay que cambiarlo.'],
  'TV Box: el televisor no lo detecta': ['Mira si prende la luz del equipo. Sin luz es la corriente; con luz es el cable, la entrada HDMI o la señal del equipo.', 'Pruébalo con otro cable y en otro televisor para saber cuál de los dos falla.'],
  'TV Box: fecha y hora mal': ['Activa la hora automática y elige la zona horaria correcta.', 'Con la hora mal, la guía sale vacía y FlujoTV puede dar el error 506.'],
  'Android desactualizado o no compatible': ['Pide la foto de la pantalla con la versión de Android.', 'Si no hay actualizaciones y la aplicación pide una versión mayor, el equipo ya no sirve para el servicio: ofrécele otro.'],
  'El equipo no conecta al wifi': ['Mira si el celular navega en ese mismo wifi. Si no navega, el problema es de su operador.', 'Si el celular sí navega, casi siempre es la clave del wifi. Con el router lejos, conviene la red que no dice 5G.'],
  'Internet lento o inestable': ['Compara con YouTube en el mismo equipo. Si también se detiene, no es el servicio.', 'Acerca el equipo al router o conéctalo por cable. Si sigue igual, lo debe revisar su operador.'],
  'Solo falla con un operador de internet': ['Pruébalo con los datos del celular. Si así funciona, el operador de la casa lo está bloqueando.', 'Anota qué operador es: si varios clientes lo reportan, avísale al proveedor.'],
  'FlujoTV: error 500': ['El operador de internet del cliente está bloqueando FlujoTV.', 'Cambia de operador de internet o usa una VPN conectada desde otro país.'],
  'FlujoTV: error 506': ['La hora del equipo está mal: corrígela.', 'Si la hora está bien, el router tiene un conflicto con la aplicación: apágalo, espera 5 minutos y vuelve a entrar.'],
  'FlujoTV: error 508': ['Los datos para entrar no son correctos. Revisa que el usuario y la contraseña estén bien escritos.', 'Se confunden fácil: el número 0 con la letra O, la l minúscula con la I mayúscula y el número 5 con la letra S.'],
  'FlujoTV: error 509': ['Hubo un conflicto al entrar: sal de la aplicación y vuelve a abrirla.', 'Si sigue igual, la versión es antigua: instala la última versión de FlujoTV.'],
  'FlujoTV: error 513': ['Los datos para entrar no son correctos. Revisa que el usuario y la contraseña estén bien escritos.', 'Se confunden fácil: el número 0 con la letra O, la l minúscula con la I mayúscula y el número 5 con la letra S.'],
  'FlujoTV: Time Out': ['La aplicación no logra conectarse a los servidores de FlujoTV.', 'Revisa la conexión a internet o reinicia el router.'],
};

const TIPOS_FALLA = GRUPOS_FALLA.flatMap(g => g.tipos);
const CAUSAS_FALLA = GRUPOS_CAUSA.flatMap(g => g.causas);

// Manda la causa. Mientras no se sepa, un equipo o un internet que falla se
// toma como del cliente y lo demás como de la cuenta. Un tipo con `afectaCuenta`
// es de la cuenta si le pasó a toda (idPantalla null).
const origenDe = ({ tipo, causa, idPantalla }) => {
  if (causa) return GRUPOS_CAUSA.find(g => g.causas.includes(causa))?.origen || 'cuenta';
  const g = GRUPOS_FALLA.find(x => x.tipos.includes(tipo));
  return g?.delCliente && !(g.afectaCuenta && idPantalla === null) ? 'cliente' : 'cuenta';
};

// Dónde estuvo el problema, en pocas palabras: los grupos de causa, juntando los
// que para el negocio son lo mismo
const LUGARES = { 'Proveedor y cuenta padre': 'Proveedor o servidor', Aplicación: 'La aplicación', 'Gestión nuestra': 'Gestión nuestra', 'Bloqueos de terceros': 'Amazon o el operador', 'Equipo del cliente': 'Equipo del cliente', 'Internet del cliente': 'Internet del cliente', Otra: 'Otra causa' };
const SIN_LUGAR = 'Sin causa anotada';
const lugarFalla = ({ causa }) => {
  if (!causa) return SIN_LUGAR;
  const g = GRUPOS_CAUSA.find(x => x.causas.includes(causa))?.grupo;
  return LUGARES[g] || (g ? 'Uso del cliente' : 'Otra causa');
};

module.exports = { lugarFalla, SIN_LUGAR, GRUPOS_FALLA, TIPOS_FALLA, GRUPOS_CAUSA, CAUSAS_FALLA, CAUSAS_PROBABLES, GRUPOS_SOLUCION, SOLUCIONES_PROBABLES, GUIA_FALLA, origenDe };
