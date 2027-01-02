// Las dos líneas del negocio y su selector. Por defecto se suman las dos; lo que
// mide la suscripción (renovación, MRR, retención) es siempre de licencias.
// En el servidor: server/services/lineas.js
export const LINEAS = [['todas', 'Todas'], ['licencias', 'Licencias'], ['equipos', 'Equipos']]
export const QUE_SUMA = { todas: 'licencias y equipos', licencias: 'solo licencias', equipos: 'solo equipos' }
