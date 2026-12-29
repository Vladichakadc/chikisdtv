// Prepara el mensaje de cobro o de renovación de un cliente. No lo envía: manda
// los datos y el navegador arma el texto con las mismas plantillas de Tareas de
// hoy y del Planificador, para que el cliente reciba siempre lo mismo.
const { Client, TablaCliente, Plan } = require('../models');
const { calcDias, varianteDe } = require('../utils/planificadorAlerta');
const { nombreCompleto } = require('../services/fallasCuenta');
const { filasPlanificador } = require('../services/filasPlanificador');
const { esLibre } = require('../services/servicioClientes');
const { buscarClientes } = require('./clientes');
const { plano, vence, ruta } = require('./texto');

const MAX_MENSAJES = 3; // pantallas de un mismo cliente
const txt = (v) => String(v ?? '').trim();

const pedir = (c) => `Redacta el mensaje para ${[c.nombre || c.nicknames?.[0], c.customerId].filter(Boolean).join(' ')}`;

async function mensaje(texto, { nombre, clienteId, tareas }) {
  const l = clienteId ? [{ customerId: clienteId }] : nombre?.length ? await buscarClientes(nombre) : [];
  if (!l.length) {
    if (nombre?.length) return { texto: `No encontré un cliente con "${nombre.join(' ')}". Revisa cómo está escrito.` };
    const { pendientes } = await tareas();
    const con = pendientes.filter(p => p.customerId).slice(0, 5);
    return { texto: con.length ? '¿Para quién? Lo preparo de a un cliente, para que lo revises. Estos son los primeros por contactar:' : '¿Para quién es el mensaje? Dime el nombre del cliente.', sugerencias: con.map(pedir) };
  }
  if (l.length > 1) return { texto: `Hay ${l.length} clientes que coinciden. ¿Cuál es?`, sugerencias: l.slice(0, 5).map(pedir) };

  const id = l[0].customerId;
  const filas = (await filasPlanificador(['idPantalla', 'customerId', 'nombre', 'apellido', 'nickname', 'pantallas', 'duracionReal', 'cortesia', 'alertaReal', 'debe', 'montoDebe', 'montoDebeUSD', 'debeDesde'])).filter(p => txt(p.customerId) === id && !esLibre(p.nickname)).map(p => ({ ...p, dias: calcDias(p.duracionReal || p.finalizacion) }));
  const quien = nombreCompleto(filas[0] || {}) || l[0].nombre || filas[0]?.nickname || `El cliente ${id}`, enlaces = [{ texto: 'Abrir ficha completa', a: ruta(id) }];
  if (!filas.length) return { texto: `${quien} no tiene servicio activo, así que no hay nada que cobrar.`, enlaces, clienteId: id };

  const deben = filas.filter(p => p.debe), porRenovar = filas.filter(p => !p.cortesia && ['vencido', 'alerta'].includes(varianteDe(p)) && p.dias != null).sort((a, b) => a.dias - b.dias);
  const t = plano(texto), quiereDeuda = /\b(deudas?|debe|saldo)\b/.test(t), quiereRenovar = /\b(renov\w*|renuev\w*|venc\w*)\b/.test(t);
  if (!deben.length && !porRenovar.length) {
    const proximo = filas.filter(p => p.dias != null).sort((a, b) => a.dias - b.dias)[0];
    return { texto: `${quien} no debe nada${proximo ? ` y ${vence(proximo.dias)}` : ''}${filas.every(p => p.cortesia) ? '. Es cortesía: no se le cobra' : ''}. No hay nada que cobrarle todavía.`, enlaces, clienteId: id };
  }
  const cobro = quiereDeuda ? deben.length > 0 : deben.length > 0 && !(quiereRenovar && porRenovar.length) && !porRenovar.length;
  const [cliente, ficha, catalogo] = await Promise.all([
    Client.findOne({ where: { customerId: id }, attributes: ['phone'], raw: true }), TablaCliente.findOne({ where: { customerId: id }, attributes: ['movil', 'pais'], raw: true }),
    cobro ? [] : Plan.findAll({ where: { activo: true }, attributes: ['nombre', 'precio', 'duracionDias', 'numeroPantallas'], raw: true }),
  ]);
  const comun = { cliente: quien, telefono: txt(cliente?.phone) || txt(ficha?.movil) || null, pais: txt(ficha?.pais) || null };
  const fila = ({ idPantalla, nickname, nombre: n, apellido, pantallas, duracionReal, finalizacion }) => ({ idPantalla, nickname, nombre: n, apellido, pantallas, duracionReal, finalizacion });
  const mensajes = cobro
    ? [{ ...comun, tipo: 'cobro', motivos: deben.map(p => ({ ...fila(p), tipo: 'cobrar', montoDebe: p.montoDebe, montoDebeUSD: p.montoDebeUSD, debeDesde: p.debeDesde || null })) }]
    : porRenovar.slice(0, MAX_MENSAJES).map(p => ({ ...comun, tipo: 'renovacion', row: fila(p), datos: { catalogo, pantallasCliente: filas.length } }));
  const otro = cobro ? porRenovar.length > 0 && `Redacta el mensaje de renovación para ${id}` : deben.length > 0 && `Redacta el mensaje de la deuda para ${id}`;
  const aviso = quiereDeuda && !deben.length ? `${quien} no tiene deudas marcadas, pero ${vence(porRenovar[0].dias)}. ` : quiereRenovar && !porRenovar.length ? `${quien} no tiene nada por renovar, pero sí una deuda. ` : '';
  return {
    texto: `${aviso}${mensajes.length > 1 ? `Preparé ${mensajes.length} mensajes para ${quien}, uno por pantalla${porRenovar.length > MAX_MENSAJES ? ' (faltan otras: ábrelas en el Planificador)' : ''}` : `Este es el mensaje ${cobro ? 'de cobro' : 'de renovación'} para ${quien}`}. Revísalo, cámbialo si quieres y envíalo tú.`,
    mensajes, enlaces, sugerencias: otro ? [otro] : undefined, clienteId: id,
  };
}

module.exports = { mensaje };
