// Opciones de Fallas y Soporte: qué pasó y cuál fue la causa.
// Los textos quedan guardados en cada falla: se pueden agregar, pero al cambiar
// uno hay que migrar las registradas.

// Lo que puede reportar un cliente. `delCliente`: es del equipo o del internet
// de una persona, no de la cuenta. Cada tipo tiene su frase para WhatsApp en
// client: fallas/mensajes.js.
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

const TIPOS_FALLA = GRUPOS_FALLA.flatMap(g => g.tipos);
const CAUSAS_FALLA = GRUPOS_CAUSA.flatMap(g => g.causas);

// Manda la causa. Mientras no se sepa, un equipo o un internet que falla se
// toma como del cliente y lo demás como de la cuenta.
const origenDe = ({ tipo, causa }) => (causa
  ? GRUPOS_CAUSA.find(g => g.causas.includes(causa))?.origen
  : GRUPOS_FALLA.find(g => g.tipos.includes(tipo))?.delCliente && 'cliente') || 'cuenta';

module.exports = { GRUPOS_FALLA, TIPOS_FALLA, GRUPOS_CAUSA, CAUSAS_FALLA, CAUSAS_PROBABLES, origenDe };
