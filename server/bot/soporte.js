// Soporte de nivel 1 con lo que ya sabe el módulo Fallas y Soporte: la guía de
// quien atiende, las causas y soluciones probables y lo que funcionó antes.
// Primero descarta lo que el cliente no puede arreglar (plan o cuenta vencidos,
// falla de toda la cuenta). Los pasos para el cliente los pone el navegador
// (client: pages/admin/fallas/nivel1.js), que ya tiene los textos y dibujos.
const { Op } = require('sequelize');
const { Planificador, CuentaPadre, FallaCuenta, VentaEquipo, Client, TablaCliente } = require('../models');
const { GUIA_FALLA, CAUSAS_PROBABLES, GRUPOS_SOLUCION, SOLUCIONES_PROBABLES } = require('../utils/catalogoFallas');
const { nombreCompleto, pantallasEnUso } = require('../services/fallasCuenta');
const { esLibre } = require('../services/servicioClientes');
const { calcDias } = require('../utils/planificadorAlerta');
const { daysFromNow } = require('../utils/dateUtils');
const { buscarClientes } = require('./clientes');
const { nombreDe, porCodigo, palabras } = require('./entidades');
const { reconocer } = require('./sintomas');
const { plano, vence, ruta } = require('./texto');

const txt = (v) => String(v ?? '').trim();
const fila = (titulo, detalle, a) => ({ titulo, detalle, a });
const n = (k, uno, varios) => `${k} ${k === 1 ? uno : varios}`;
const ENLACES = [{ texto: 'Abrir Fallas y Soporte', a: '/admin/fallas' }];
const DIAS_MISMA_CAIDA = 3;
// Un cargador dañado no tiene que ver con el plan ni con la cuenta padre
const delAparato = (tipo) => /^(Fire TV|TV Box):/.test(tipo) || ['El equipo no conecta al wifi', 'Internet lento o inestable', 'Android desactualizado o no compatible'].includes(tipo);

async function datosCliente(id) {
  const [todas, cliente, ficha, equipos] = await Promise.all([
    Planificador.findAll({ attributes: ['idPantalla', 'cuentaId', 'customerId', 'nombre', 'apellido', 'nickname', 'duracionReal', 'finalizacion'], raw: true }),
    Client.findOne({ where: { customerId: id }, attributes: ['phone'], raw: true }), TablaCliente.findOne({ where: { customerId: id }, attributes: ['nombre', 'apellido', 'movil', 'pais'], raw: true }),
    VentaEquipo.findAll({ where: { customerId: id }, attributes: ['tipoFire', 'sku', 'fecha'], raw: true }),
  ]);
  const pantallas = todas.filter(p => txt(p.customerId) === id && !esLibre(p.nickname));
  const ultimo = equipos.sort((a, b) => (txt(a.fecha) < txt(b.fecha) ? 1 : -1))[0], modelo = txt(`${ultimo?.tipoFire || ''} ${ultimo?.sku || ''}`).toLowerCase();
  return {
    id, pantallas, nombre: nombreCompleto(ficha || {}) || nombreCompleto(pantallas[0] || {}) || pantallas[0]?.nickname || `Cliente ${id}`,
    nombrePila: txt(ficha?.nombre || pantallas[0]?.nombre), telefono: txt(cliente?.phone) || txt(ficha?.movil) || null, pais: txt(ficha?.pais) || null,
    equipo: /fire/.test(modelo) ? 'fire' : /box|onn/.test(modelo) ? 'box' : null,
  };
}

// Lo que se revisa antes de pedirle algo al cliente
async function revisar(c, tipo) {
  const cuentas = [...new Set(c.pantallas.map(p => p.cuentaId))], filas = [];
  const [padres, fallas] = await Promise.all([
    CuentaPadre.findAll({ where: { cuentaId: { [Op.in]: cuentas } }, attributes: ['cuentaId', 'fechaFin'], raw: true }),
    FallaCuenta.findAll({ attributes: ['cuentaId', 'customerId', 'idPantalla', 'tipo', 'fecha', 'solucionada', 'solucion'], raw: true }),
  ]);
  const servicio = !delAparato(tipo), avisos = [];
  const fin = c.pantallas.map(p => calcDias(p.duracionReal || p.finalizacion)).filter(d => d != null).sort((a, b) => a - b)[0];
  if (!c.pantallas.length) avisos.push('no tiene servicio activo');
  else filas.push(fila('Su plan', vence(fin)));
  if (fin != null && fin < 0 && servicio) avisos.push(`su plan ${vence(fin)}`);
  for (const p of padres) {
    const d = calcDias(p.fechaFin);
    filas.push(fila(`Cuenta ${p.cuentaId}`, vence(d)));
    if (d != null && d < 0 && servicio) avisos.push(`la cuenta padre ${p.cuentaId} ${vence(d)}`);
  }
  const abiertas = fallas.filter(f => cuentas.includes(f.cuentaId) && !f.solucionada), general = abiertas.find(f => !f.idPantalla && !f.customerId);
  const otros = new Set(abiertas.filter(f => f.customerId && txt(f.customerId) !== c.id && f.fecha >= daysFromNow(-DIAS_MISMA_CAIDA) && !delAparato(f.tipo)).map(f => txt(f.customerId)));
  let deCuenta = false;
  if (servicio && general) { deCuenta = true; avisos.push(`la cuenta ${general.cuentaId} ya tiene una falla general abierta (${general.tipo})`); }
  else if (servicio && otros.size) { deCuenta = true; avisos.push(`${n(otros.size, 'otro cliente de su cuenta reportó', 'otros clientes de su cuenta reportaron')} fallas en los últimos ${DIAS_MISMA_CAIDA} días`); }
  else if (cuentas.length && servicio) filas.push(fila('Otros reportes en su cuenta', 'ninguno reciente'));
  const suyas = fallas.filter(f => txt(f.customerId) === c.id && f.tipo === tipo && f.fecha >= daysFromNow(-90)).sort((a, b) => (a.fecha < b.fecha ? 1 : -1));
  if (suyas.length) filas.push(fila('Le ha pasado en 90 días', `${n(suyas.length, 'vez', 'veces')}${suyas.find(f => f.solucion) ? `; la última se arregló así: ${suyas.find(f => f.solucion).solucion}` : ''}`));
  const abierta = suyas.find(f => !f.solucionada);
  return { filas, avisos, deCuenta, abierta: abierta?.fecha };
}

// Lo que de verdad funcionó en las fallas ya cerradas de este tipo
async function funciono(tipo) {
  const l = (await FallaCuenta.findAll({ where: { tipo }, attributes: ['solucion', 'solucionada'], raw: true })).filter(f => f.solucionada && txt(f.solucion)), m = new Map();
  for (const f of l) m.set(f.solucion, (m.get(f.solucion) || 0) + 1);
  const [mejor] = [...m].sort((a, b) => b[1] - a[1]);
  return mejor && mejor[1] >= 2 ? { solucion: mejor[0], veces: mejor[1], total: l.length } : null;
}
const probables = (tipo) => (CAUSAS_PROBABLES[tipo] || []).map(c => ({ causa: c, solucion: SOLUCIONES_PROBABLES[c]?.[0] })).filter(x => x.solucion);
const estaAbierta = async (c, tipo) => !!(c && await FallaCuenta.count({ where: { customerId: c.id, tipo, solucionada: null } }));
const deQuien = (c) => (c ? ` de ${c.nombre} ${c.id}` : '');

const sinTipo = (c, opciones) => ({
  texto: opciones ? '¿Qué equipo tiene? Los pasos cambian.' : `¿Qué le pasa${c ? ` a ${c.nombre}` : ' al cliente'}? Dime el código de error o lo que ve en la pantalla.`,
  sugerencias: (opciones || ['Se congela', 'Sin señal', 'Pantalla negra', 'La aplicación no abre', 'Clave o acceso', 'Fire TV: el control no responde']).map(o => (c ? `${o}: ${c.nombre} ${c.id}` : o)), enlaces: ENLACES, clienteId: c?.id,
});

// A quién le pasa: la pantalla que dijo, el nombre o de quien se venía hablando
async function deQuienHabla(texto, { clienteId } = {}) {
  const [pantalla] = porCodigo(palabras(texto), await pantallasEnUso(), p => p.idPantalla);
  if (pantalla?.customerId) return { id: txt(pantalla.customerId) };
  const error = plano(texto).match(/\berror\D{0,12}(\d{3})\b/)?.[1], dichas = nombreDe(texto).filter(w => w !== error);
  let l = dichas.length ? await buscarClientes(dichas, { completas: true }) : [];
  if (!l.length && dichas.length > 1) {
    // Sobra una palabra del relato, pero las demás son de alguien
    const todos = new Set((await buscarClientes(null)).flatMap(x => palabras(x.nombre))), suyas = dichas.filter(w => todos.has(w));
    if (suyas.length) l = await buscarClientes(suyas, { completas: true });
  }
  if (l.length > 1) return { varios: l };
  return { id: l[0]?.customerId || clienteId };
}

async function soporte(texto, ctx = {}) {
  const { tipo, equipo, opciones } = reconocer(texto), quien = ctx.paso ? { id: ctx.clienteId } : await deQuienHabla(texto, ctx);
  if (quien.varios) return { texto: `Hay ${quien.varios.length} clientes que coinciden. ¿A cuál le pasa?`, sugerencias: quien.varios.slice(0, 5).map(x => `${tipo || 'Tiene una falla'}: ${x.nombre} ${x.customerId}`) };
  const c = quien.id ? await datosCliente(quien.id) : null;
  if (!tipo) return sinTipo(c, opciones);
  const [r, h] = await Promise.all([c ? revisar(c, tipo) : { filas: [], avisos: [] }, funciono(tipo)]);
  const guia = GUIA_FALLA[tipo] || [], filas = [...r.filas];
  if (r.abierta) filas.push(fila('Ya está registrada', `abierta desde el ${r.abierta}`));
  if (h) filas.push(fila('Lo que más ha funcionado', `${h.solucion} (${h.veces} de ${h.total})`));
  const antes = !r.avisos.length ? '' : r.deCuenta
    ? `Ojo, ${r.avisos.join(' y ')}. Puede ser de la cuenta y no de su equipo: revísala con el proveedor antes de pedirle pasos al cliente. `
    : `Ojo, ${r.avisos.join(' y ')}. Revisa eso primero. `;
  return {
    texto: `${tipo}. ${antes}${guia.join(' ') || 'No tengo una guía para esta falla. Sigue los pasos básicos y pide una foto.'}`,
    filas,
    soporte: { tipo, equipo: equipo || c?.equipo || null, deCuenta: !!r.deCuenta, cliente: c && { nombre: c.nombrePila || c.nombre, telefono: c.telefono, pais: c.pais, nicknames: c.pantallas.length > 1 ? c.pantallas.map(p => p.nickname).filter(Boolean) : [] } },
    enlaces: c ? [...ENLACES, { texto: 'Abrir ficha completa', a: ruta(c.id) }] : ENLACES,
    sugerencias: ['Ya funciona', 'Sigue igual', ...(c?.pantallas.length && !r.abierta ? [`Registra falla ${tipo}${deQuien(c)}`] : [])], clienteId: c?.id,
  };
}

// Se arregló con los pasos: lo del proveedor va de último
const DEL_PROVEEDOR = new Set(GRUPOS_SOLUCION.find(g => g.grupo === 'Proveedor').soluciones);
const deNivel1 = (l) => [...l.filter(s => !DEL_PROVEEDOR.has(s)), ...l.filter(s => DEL_PROVEEDOR.has(s))];

// "Sigue igual": qué más probar y cuándo deja de ser nivel 1
async function sigueIgual(texto, { clienteId } = {}) {
  const { tipo, opciones } = reconocer(texto), c = clienteId ? await datosCliente(clienteId) : null;
  if (!tipo) return sinTipo(c, opciones);
  const abierta = await estaAbierta(c, tipo);
  const guia = GUIA_FALLA[tipo] || [], escala = guia.filter(g => /\b(escala|rep[oó]rtal[oa]|proveedor|garant[ií]a|ofr[eé]cele|operador|foto)\b/i.test(g));
  return {
    texto: `Si ya hizo los pasos y sigue igual, pasa a nivel 2. ${(escala.length ? escala : ['Pide una foto o un video corto de la pantalla y en qué paso quedó.']).join(' ')} ${abierta ? 'Ya está registrada: anota lo que probaron en Fallas y Soporte.' : 'Regístrala para hacerle seguimiento.'}`,
    filas: probables(tipo).slice(0, 5).map(x => fila(x.causa, x.solucion)), nota: 'Arriba van las causas más probables de esta falla y cómo se suelen arreglar.',
    enlaces: ENLACES, sugerencias: c?.pantallas.length && !abierta ? [`Registra falla ${tipo}${deQuien(c)}`] : ['¿Qué fallas hay abiertas?'], clienteId: c?.id,
  };
}

async function yaFunciona(texto, { clienteId } = {}) {
  const { tipo } = reconocer(texto), c = clienteId ? await datosCliente(clienteId) : null;
  if (!tipo || !c?.pantallas.length) return { texto: 'Qué bueno. Si me dices de qué cliente era, la dejo registrada como solucionada.', enlaces: ENLACES, clienteId: c?.id };
  if (await estaAbierta(c, tipo)) return { texto: `Qué bueno. La falla de ${c.nombre} sigue abierta: ciérrala en Fallas y Soporte y anota qué se hizo.`, enlaces: ENLACES, clienteId: c.id };
  const h = await funciono(tipo), soluciones = [...new Set([h?.solucion, ...deNivel1(probables(tipo).map(x => x.solucion))].filter(Boolean))].slice(0, 5);
  return { texto: `Qué bueno. ¿Con qué se arregló? Así la próxima vez sé qué funciona con "${tipo}".`, sugerencias: [...soluciones.map(s => `Registra falla ${tipo}${deQuien(c)}, solucionada: ${s}`), `Registra falla ${tipo}${deQuien(c)}, solucionada`], enlaces: ENLACES, clienteId: c.id };
}

module.exports = { soporte, sigueIgual, yaFunciona };
