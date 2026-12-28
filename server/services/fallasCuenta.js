// Fallas y soporte: reportes de clientes y caídas de cuentas padre, con los
// datos para saber qué cuentas dan problemas y qué bajas vinieron después.
// Los resúmenes se arman en la página (client: pages/admin/fallas/resumen.js),
// porque cambian con los filtros.
const { FallaCuenta, AvisoFalla, CuentaPadre, Planificador, Baja } = require('../models');
const { todayStr } = require('../utils/dateUtils');
const { categoriaMotivo } = require('../utils/motivosBaja');

// Lo que puede reportar un cliente. Los textos quedan guardados en cada falla:
// se pueden agregar, pero al cambiar uno hay que migrar las registradas.
// `delCliente`: es del equipo o del internet de una persona, no de la cuenta.
// Cada tipo tiene su frase para WhatsApp en client: fallas/mensajes.js.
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
  ] },
  { grupo: 'Aplicación', tipos: [
    'La aplicación no abre',
    'La aplicación se cierra sola',
    'La aplicación pide actualizar',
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
const TIPOS_FALLA = GRUPOS_FALLA.flatMap(g => g.tipos);
const TIPOS_DEL_CLIENTE = GRUPOS_FALLA.filter(g => g.delCliente).flatMap(g => g.tipos);
// Las dos del cliente no cuentan contra la cuenta padre (copia en resumen.js)
const CAUSAS_FALLA = ['Proveedor o cuenta padre', 'Clave o aplicación', 'Internet del cliente', 'Equipo del cliente', 'Otra'];

const enUso = (p) => !!p.nickname && !/libre/i.test(p.nickname);
const nombreCompleto = (p) => [p.nombre, p.apellido].map(v => String(v || '').trim()).filter(Boolean).join(' ') || p.nickname || null;
const porId = (a, b) => a.localeCompare(b, 'es', { numeric: true });

// Aquí nunca viajan usuario ni contraseña de la cuenta
async function pantallasEnUso(where = {}) {
  const l = await Planificador.findAll({ where, attributes: ['idPantalla', 'cuentaId', 'customerId', 'nombre', 'apellido', 'nickname', 'pantallas'], raw: true });
  return l.filter(enUso);
}

async function fallasCuenta() {
  const [fallas, cuentas, pantallas, bajas, avisos] = await Promise.all([
    FallaCuenta.findAll({ order: [['fecha', 'DESC'], ['id', 'DESC']], raw: true }),
    CuentaPadre.findAll({ attributes: ['cuentaId'], raw: true }),
    pantallasEnUso(),
    Baja.findAll({ attributes: ['idBaja', 'customerId', 'nombre', 'apellido', 'nickname', 'fechaBaja', 'motivo'], raw: true }),
    AvisoFalla.findAll({ attributes: ['fallaId', 'clave', 'etapa'], raw: true }),
  ]);
  const claves = (id, etapa) => avisos.filter(a => a.fallaId === id && a.etapa === etapa).map(a => a.clave);
  return {
    hoy: todayStr(), tipos: TIPOS_FALLA, gruposTipos: GRUPOS_FALLA, causas: CAUSAS_FALLA,
    fallas: fallas.map((f) => {
      const avisados = claves(f.id, 'aviso'), contados = claves(f.id, 'arreglada');
      return { ...f, tipoDelCliente: TIPOS_DEL_CLIENTE.includes(f.tipo), clientes: f.clientes ? JSON.parse(f.clientes) : [], avisados: avisados.length, porContar: avisados.filter(c => !contados.includes(c)).length };
    }),
    cuentas: cuentas.map(c => c.cuentaId).sort(porId),
    pantallas: pantallas.map(p => ({ idPantalla: p.idPantalla, cuentaId: p.cuentaId, customerId: p.customerId, nickname: p.nickname, pantallas: Number(p.pantallas) || 1, cliente: nombreCompleto(p) }))
      .sort((a, b) => a.cliente.localeCompare(b.cliente, 'es') || porId(a.idPantalla, b.idPantalla)),
    // Un cambio de cuenta no es un cliente que se fue
    bajas: bajas.filter(b => b.fechaBaja).map(b => ({ idBaja: b.idBaja, customerId: b.customerId, cliente: nombreCompleto(b), fechaBaja: b.fechaBaja, motivo: b.motivo, clave: categoriaMotivo(b.motivo).clave }))
      .filter(b => b.clave !== 'cambio_cuenta'),
  };
}

module.exports = { GRUPOS_FALLA, TIPOS_FALLA, CAUSAS_FALLA, nombreCompleto, pantallasEnUso, fallasCuenta };
