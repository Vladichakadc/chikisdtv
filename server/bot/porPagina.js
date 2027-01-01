// Qué preguntar en cada página: Chiki lo ofrece según la que esté abierta.
// asistentePagina.test.js comprueba que todas se saben contestar y que ninguna
// página del menú se quede sin las suyas.
const POR_PAGINA = {
  '/admin': ['¿Cómo va el negocio?', '¿Qué tengo que hacer hoy?', '¿Cuánto entró este mes?'],
  '/admin/planificador': ['¿Quién vence esta semana?', '¿Hay pantallas libres?', '¿Quién está vencido?'],
  '/admin/clients': ['¿Cuántos clientes tengo?', '¿Qué clientes no tienen teléfono?', '¿Quiénes podrían irse?'],
  '/admin/analisis-clientes': ['¿Quiénes son mis mejores clientes?', '¿De qué ciudad son mis clientes?', '¿Quién ha referido clientes?'],
  '/admin/retencion': ['¿Cuál es la tasa de renovación?', '¿Quiénes podrían irse?', '¿Quiénes se van más?'],
  '/admin/fallas': ['¿Qué fallas hay abiertas?', '¿Qué equipo falla más?', '¿Dónde estuvo el problema de las fallas?'],
  '/admin/subscriptions': ['¿Quién vence esta semana?', '¿Quién está vencido?', '¿Qué plan se vende más?'],
  '/admin/bajas': ['¿Por qué se van los clientes?', '¿A quién puedo recuperar?', '¿Cuántas bajas hubo cada mes?'],
  '/admin/analisis-bajas': ['¿Por qué se van los clientes?', '¿De dónde salen las bajas?', '¿A quién puedo recuperar?'],
  '/admin/payments': ['¿Cuánto entró este mes?', '¿Quién me debe?', '¿Por qué medio me pagan más?'],
  '/admin/analisis-pagos': ['¿Qué días vencen más planes?', 'Ventas por día', '¿Por qué medio me pagan más?'],
  '/admin/plans': ['¿Qué plan se vende más?', '¿Qué plan deja más margen?', 'Gráfica de ventas por plan'],
  '/admin/ventas-dispositivos': ['¿Cuántos equipos vendí este año?', '¿Quiénes tienen equipos en garantía?', '¿Cuántos equipos hay en bodega?'],
  '/admin/analisis-dispositivos': ['¿Cuántos equipos vendí este año?', '¿Quiénes tienen equipos en garantía?', '¿Qué referencia deja más utilidad?'],
  '/admin/devices': ['¿Cuántos equipos hay en bodega?', '¿Cuánto lleva guardado cada equipo?', '¿Cuánto capital tengo en bodega?'],
  '/admin/analisis-inventario': ['¿Cuánto capital tengo en bodega?', '¿Qué referencia deja más utilidad?', '¿Cuánto lleva guardado cada equipo?'],
  '/admin/cuentas-padre': ['¿Qué cuentas padre vencen?', '¿Qué cuentas fallan más?', 'Mapa de cuentas'],
  '/admin/costo-pantalla': ['¿Cuáles fueron las últimas recargas?', '¿Cuánto cuesta cada pantalla?', '¿Cuánto gasté en recargas este año?'],
  '/admin/analisis-costo-pantalla': ['¿Cuánto cuesta cada pantalla?', '¿Cuántos créditos recargué?', '¿Cuáles fueron las últimas recargas?'],
  '/admin/proyeccion-recargas': ['¿Qué cuentas padre vencen?', '¿Cuánto cuesta cada pantalla?', '¿Cuáles fueron las últimas recargas?'],
  '/admin/analisis-financiero': ['Dame conclusiones financieras', '¿Por qué cambió el ingreso?', 'Estado de resultados'],
  '/admin/gastos-y-metas': ['¿Cómo voy con la meta?', '¿Cómo va la meta de renovaciones?', 'Escenarios de caja'],
};
const preguntasDe = (ruta) => (Object.hasOwn(POR_PAGINA, String(ruta)) ? POR_PAGINA[ruta] : []);

module.exports = { POR_PAGINA, preguntasDe };
