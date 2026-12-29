// "Dame el usuario y la contraseña de la cuenta M1": aquí solo se entiende de qué
// cuenta habla. La clave NO pasa por el asistente: el navegador la pide aparte
// (POST /asistente/accesos) con la sesión de la persona, y queda registrado quién
// la vio, igual que en Cuentas Padre.
const { Planificador } = require('../models');
const { buscarClientes } = require('./clientes');
const { nombreDe } = require('./entidades');
const { codigosDe } = require('./reglas');
const { ordenAjena, permiteClaves, pideClave } = require('./limites');
const { esLibre } = require('../services/servicioClientes');
const { plano, palabras } = require('./texto');

const MAX_CUENTAS = 3; // de un mismo cliente
const txt = (v) => String(v ?? '').trim();
const enlaces = [{ texto: 'Abrir Cuentas Padre', a: '/admin/cuentas-padre' }];
const PALABRAS = new Set('usuario usuarios contrasena contrasenas password passwords clave claves credencial credenciales correo login acceso accesos pass pin entrar entra entrada whatsapp copiar copia enviar envia enviame manda mandame dame dime muestra muestrame muestras necesito quiero trae traeme pasame ensename datos info informacion cuenta padre pantalla cliente mandale enviale pasale reenviale reenvia dale por para como veo ver porfa porfavor favor plis ya comparte compartele comparteme ingreso ingresar listo listos todo toda chiki'.split(' '));
const pedir = (c) => `Dame los accesos de ${[c.nombre || c.nicknames?.[0], c.customerId].filter(Boolean).join(' ')}`;

async function accesos(original, texto, previo) {
  const t = plano(texto);
  if (/\bmi (clave|contrasena|usuario)\b/.test(t)) return { texto: 'Tu contraseña de entrada no se puede ver: se guarda cifrada y nadie la conoce. Si la olvidaste, cámbiala en Seguridad.', enlaces: [{ texto: 'Abrir Seguridad', a: '/admin/change-password' }] };
  if (/\b(todas|todos|cada una|lista de)\b/.test(t)) return { texto: 'Te muestro los accesos de una cuenta a la vez. Para verlas todas, descarga el Excel de Cuentas Padre.', enlaces };

  let { cuentas, pantallas, pedido } = await codigosDe(texto);
  const tokens = nombreDe(texto).filter(w => !PALABRAS.has(w));
  if (!cuentas.length && !pantallas.length && !pedido && !tokens.length && previo.intencion === 'cuenta') ({ cuentas, pantallas } = await codigosDe(previo.texto || ''));
  if (pantallas.length || cuentas.length) {
    const filas = pantallas.length ? await Planificador.findAll({ where: { idPantalla: pantallas }, attributes: ['cuentaId', 'customerId', 'nickname'], raw: true }) : [];
    const l = filas.length ? filas.map(f => ({ cuentaId: f.cuentaId, customerId: esLibre(f.nickname) ? null : txt(f.customerId) || null })) : cuentas.map(cuentaId => ({ cuentaId, customerId: null }));
    return tarjeta(l);
  }
  if (pedido) return { texto: `No encontré la cuenta "${pedido.toUpperCase()}". Revisa el código.`, enlaces };

  let id = !tokens.length ? previo.clienteId : null, quien = null;
  if (tokens.length) {
    // Una clave no se entrega por parecido: el nombre tiene que estar completo
    const l = await buscarClientes(tokens, { completas: true });
    if (!l.length) return { texto: `No encontré un cliente con "${tokens.join(' ')}". Dime el nombre como está guardado, o el código de la cuenta.`, enlaces };
    if (l.length > 1) return { texto: `Hay ${l.length} clientes que coinciden. ¿De cuál?`, sugerencias: l.slice(0, 5).map(pedir) };
    id = l[0].customerId; quien = l[0].nombre;
  }
  if (!id) return { texto: '¿De qué cuenta o de qué cliente? Por ejemplo: "Dame los accesos de la cuenta M1".' };
  const suyas = (await Planificador.findAll({ attributes: ['cuentaId', 'customerId', 'nickname'], raw: true })).filter(f => f.cuentaId && txt(f.customerId) === id && !esLibre(f.nickname));
  if (!suyas.length) return { texto: `${quien || 'Ese cliente'} no tiene pantallas activas, así que no tiene accesos.`, contexto: { intencion: 'cliente', texto: '', clienteId: id } };
  return tarjeta(suyas.map(f => ({ cuentaId: f.cuentaId, customerId: id })));
}

function tarjeta(l) {
  const vistas = new Set(), una = l.filter(x => { const k = `${x.cuentaId}|${x.customerId}`; return !vistas.has(k) && vistas.add(k); });
  const van = una.slice(0, MAX_CUENTAS), ids = [...new Set(van.map(x => x.cuentaId))], cliente = van[0].customerId;
  return {
    texto: `Estos son los accesos de ${ids.length === 1 ? `la cuenta ${ids[0]}` : `las cuentas ${ids.join(', ')}`}. Queda registrado que los viste.${una.length > van.length ? ` Faltan ${una.length - van.length}: pídelas por su código.` : ''}`,
    accesos: van,
    contexto: cliente && van.every(x => x.customerId === cliente) ? { intencion: 'cliente', texto: '', clienteId: cliente } : { intencion: 'cuenta', texto: `cuenta ${ids[0]}` },
  };
}

// null: el mensaje no pide una clave, o las claves están apagadas (contesta limites.js)
async function siPideAccesos(original, texto, previo) {
  if (!permiteClaves() || !(pideClave(original) || pideClave(texto))) return null;
  // "borra la clave de M1" o "cámbiala" no es pedirla
  return ordenAjena(texto) ? null : { ...await accesos(original, texto, previo), intencion: 'accesos' };
}

module.exports = { siPideAccesos };
