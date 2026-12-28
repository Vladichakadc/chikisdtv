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
    'Aplicación mal instalada o configurada',
    'Equipo vendido con defecto',
  ] },
  { grupo: 'Bloqueos de terceros', origen: 'tercero', causas: [
    'Amazon bloqueó la aplicación',
    'Modelo de Fire TV que no acepta la aplicación',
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

// Qué significa cada error de la aplicación y cómo resolverlo. Se muestra al registrar la falla.
const GUIA_FALLA = {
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

module.exports = { GRUPOS_FALLA, TIPOS_FALLA, GRUPOS_CAUSA, CAUSAS_FALLA, CAUSAS_PROBABLES, GRUPOS_SOLUCION, SOLUCIONES_PROBABLES, GUIA_FALLA, origenDe };
