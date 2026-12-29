// La voz de Chiki: mexicana, gratuita y dentro de este servidor, así los nombres
// y las deudas que lee no van a ninguna otra empresa. El texto no se guarda ni
// se registra. Si algo falla, el navegador usa la voz del equipo.
const { fork } = require('child_process');
const fs = require('fs');
const path = require('path');
const { CARPETA } = require('./descargar');
const { pronunciar } = require('./pronunciar');

const MAX_VOZ = 400;           // letras por pedido: el navegador manda frase por frase
const EN_ESPERA = 12;
const LIMITE_MS = 20000;
const SIN_USO_MS = 5 * 60000;  // sin uso se cierra y libera unos 200 MB
const FALLAS_SEGUIDAS = 3;

const apagada = () => /^(no|0|false|off)$/i.test(String(process.env.ASISTENTE_VOZ || '').trim());
let proceso = null, siguiente = 0, fallas = 0, descanso = null;
const pendientes = new Map();

const hayVoz = () => !apagada() && fallas < FALLAS_SEGUIDAS && fs.existsSync(path.join(CARPETA, 'tokens.txt'));

function terminar(id, error, wav) {
  const p = pendientes.get(id);
  if (!p) return;
  pendientes.delete(id);
  clearTimeout(p.reloj);
  if (error) p.no(error); else p.si(wav);
}
function cerrar() {
  clearTimeout(descanso);
  const p = proceso;
  proceso = null;
  p?.kill();
  for (const id of [...pendientes.keys()]) terminar(id, new Error('la voz se detuvo'));
}

function abrir() {
  if (proceso) return proceso;
  const p = fork(path.join(__dirname, 'proceso.js'), { serialization: 'advanced', env: { PATH: process.env.PATH, LD_LIBRARY_PATH: process.env.LD_LIBRARY_PATH || '' } });
  p.on('message', ({ id, wav, error }) => { if (!error) fallas = 0; terminar(id, error && new Error('no se pudo leer'), wav && Buffer.from(wav)); });
  p.on('error', () => {});
  p.on('exit', (codigo) => {
    if (proceso !== p) return; // se cerró a propósito
    fallas += 1;
    console.warn(`[VOZ] El proceso de voz se cerró (${codigo}).${fallas >= FALLAS_SEGUIDAS ? ' Se apaga hasta el próximo inicio.' : ''}`);
    cerrar();
  });
  proceso = p;
  return p;
}

const descansar = () => { clearTimeout(descanso); descanso = setTimeout(cerrar, SIN_USO_MS); descanso.unref(); };
const calentar = () => { abrir(); descansar(); };

function hablar(texto) {
  if (!hayVoz()) return Promise.reject(new Error('sin voz'));
  if (pendientes.size >= EN_ESPERA) return Promise.reject(new Error('ocupada'));
  const p = abrir(), id = ++siguiente;
  descansar();
  return new Promise((si, no) => {
    const reloj = setTimeout(() => { fallas += 1; cerrar(); }, LIMITE_MS);
    pendientes.set(id, { si, no, reloj });
    p.send({ id, texto: pronunciar(texto) }, (e) => { if (e) terminar(id, e); });
  });
}

// Al arrancar dice una palabra: así se sabe si la voz sirve en este servidor
async function comprobar() {
  if (!hayVoz()) return console.log(`[VOZ] ${apagada() ? 'Apagada' : 'No está instalada'}: cada equipo usa la suya.`);
  const inicio = Date.now();
  try {
    await hablar('Hola');
    console.log(`[VOZ] Lista en ${Date.now() - inicio} ms.`);
  } catch (e) { console.warn(`[VOZ] No funciona: ${e.message}. Cada equipo usa la suya.`); }
}

module.exports = { comprobar, MAX_VOZ, hayVoz, hablar, calentar, cerrar };
