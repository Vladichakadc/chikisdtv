// Guarda lo que el asistente no supo contestar, para agregarlo a intenciones.js.
// Solo el texto sin datos de nadie: ni nombres, ni números, ni quién preguntó.
const { Op } = require('sequelize');
const { BotPregunta, TablaCliente, Planificador, Baja, Venta, VentaEquipo } = require('../models');
const { VOCABULARIO, parecida } = require('./lenguaje');
const { todayStr, daysFromNow } = require('../utils/dateUtils');
const { aprende } = require('./limites');
const { plano, palabras } = require('./texto');

const DIAS_GUARDADAS = 180;
const MAX_PREGUNTAS = 500;

// Alguien que todavía no es cliente no está en ninguna tabla
const NOMBRES_COMUNES = new Set(('adriana alberto alejandra alejandro alex alexander alfonso alicia alvaro amanda ana andrea andres angela angelica angie antonio armando arturo beatriz bernardo blanca brayan camila camilo carla carlos carmen carolina catalina cecilia cesar claudia cristian cristina daniel daniela david diana diego edgar eduardo edwin elena eliana elizabeth enrique ernesto esteban fabian felipe fernanda fernando francisco gabriel gabriela german gerardo gilberto giovanni gladys gloria gonzalo guillermo gustavo hector henry hernan hernando hugo ignacio ines isabel ivan jaime jairo javier jennifer jesus jhon john johana jorge jose juan juana juliana julian julio karen karol katherine laura leidy leonardo leonor liliana lina lorena lucia luis luisa luz manuel marcela marcos margarita maria mariana mario marta martha martin mateo mauricio mercedes miguel milena monica nancy natalia nelson nestor nicolas norma olga omar orlando oscar pablo paola patricia paula pedro pilar rafael ramiro ramon raul ricardo roberto rocio rodrigo rosa ruben samuel sandra santiago sara sebastian sergio silvia sofia sonia susana teresa valentina vanessa veronica victor viviana william wilson yolanda '
  + 'acosta aguilar alvarez arias bedoya betancur caicedo cardenas cardona castano castillo castro contreras correa cortes diaz duque escobar espinosa fernandez florez franco garcia gil giraldo gomez gonzalez guerrero gutierrez guzman henao hernandez herrera hurtado jaramillo jimenez leon londono lopez lozano marin marquez martinez mejia mendoza molina montoya morales moreno munoz murillo navarro ortiz osorio ospina parra patino pena perez pineda pinto quintero ramirez ramos restrepo reyes rincon rios rivera rodriguez rojas romero rosales ruiz salazar sanchez santos serrano sierra silva soto suarez tellez torres trujillo valencia vargas vasquez vega velasquez velez vera vergara villa zapata zuluaga').split(' '));

// También quienes ya se fueron o solo compraron un equipo
async function nombresConocidos() {
  const campos = ['nombre', 'apellido', 'nickname'];
  const listas = await Promise.all([[TablaCliente, campos.slice(0, 2)], ...[Planificador, Baja, Venta, VentaEquipo].map(M => [M, campos])]
    .map(([M, attributes]) => M.findAll({ attributes, raw: true })));
  return new Set(listas.flat().flatMap(f => palabras(campos.map(c => f[c]).join(' '))).filter(w => w.length > 1 && !VOCABULARIO.has(w)));
}

// "¿Marta 3001112233 pidió factura?" → "[nombre] [numero] pidio factura"
function sinDatos(original, nombres) {
  const largos = [...nombres].filter(n => n.length >= 4);
  const ws = String(original).replace(/\S+@\S+/g, ' 0 ').replace(/\+?\d[\d\s().-]{5,}\d/g, ' 0 ').split(/[^\p{L}\p{M}\d]+/u).filter(Boolean).map((cruda, i) => {
    const w = plano(cruda);
    if (/\d/.test(w)) return '[numero]';
    if (VOCABULARIO.has(w)) return w;
    // Con mayúscula en medio de la frase es un nombre propio
    if (nombres.has(w) || NOMBRES_COMUNES.has(w) || (i > 0 && /^\p{Lu}/u.test(cruda)) || (w.length >= 4 && largos.some(n => parecida(w, n)))) return '[nombre]';
    return w;
  });
  return ws.filter((w, i) => !(w.startsWith('[') && w === ws[i - 1])).join(' ').slice(0, 300);
}

// Nunca impide contestar: si no se puede guardar, solo se anota en el registro
async function apuntar(original, motivo) {
  if (!aprende()) return;
  try {
    const texto = sinDatos(original, await nombresConocidos());
    if (texto.split(' ').filter(w => !w.startsWith('[')).length < 2) return; // no enseña nada
    const hoy = todayStr();
    await BotPregunta.destroy({ where: { ultima: { [Op.lt]: daysFromNow(-DIAS_GUARDADAS) } } });
    if (!await BotPregunta.findOne({ where: { texto }, attributes: ['id'], raw: true }) && await BotPregunta.count() >= MAX_PREGUNTAS) return;
    const [fila] = await BotPregunta.findOrCreate({ where: { texto }, defaults: { texto, motivo, veces: 0, ultima: hoy } });
    await fila.increment('veces');
    await fila.update({ motivo, ultima: hoy });
  } catch (e) { console.warn(`[ASISTENTE] No se guardó la pregunta sin respuesta: ${e.message}`); }
}

module.exports = { apuntar, sinDatos, DIAS_GUARDADAS };
