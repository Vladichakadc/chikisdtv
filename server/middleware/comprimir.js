// Lo que viaja al celular, comprimido (sin dependencias: zlib viene con Node).
// Los archivos de la aplicación ya salen comprimidos del build (vite.config.js) y
// aquí solo se elige el que entiende el navegador; las respuestas, al momento.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const MINIMO = 1024;
const TEXTO = /^(application\/(json|javascript|manifest\+json)|text\/|image\/svg)/;
const acepta = (req, tipo) => new RegExp(`\\b${tipo}\\b(?!\\s*;\\s*q=0(\\.0*)?(,|$))`).test(String(req.headers['accept-encoding'] || ''));

function comprimirRespuestas(req, res, next) {
  const enviar = res.send.bind(res), como = acepta(req, 'br') ? 'br' : acepta(req, 'gzip') ? 'gzip' : null;
  res.send = (cuerpo) => {
    res.send = enviar; // una sola vez: el envío final pasa de largo
    const tipo = String(res.get('Content-Type') || '');
    if ((typeof cuerpo !== 'string' && !Buffer.isBuffer(cuerpo)) || !TEXTO.test(tipo) || Buffer.byteLength(cuerpo) < MINIMO) return enviar(cuerpo);
    res.vary('Accept-Encoding');
    if (!como || res.get('Content-Encoding') || req.method === 'HEAD') return enviar(cuerpo);
    const datos = Buffer.from(cuerpo), listo = (err, chico) => {
      if (res.headersSent || res.destroyed) return;
      if (err) { enviar(cuerpo); return; }
      if (!/charset/i.test(tipo)) res.set('Content-Type', `${tipo}; charset=utf-8`);
      res.set('Content-Encoding', como);
      enviar(chico);
    };
    if (como === 'br') zlib.brotliCompress(datos, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: datos.length } }, listo);
    else zlib.gzip(datos, { level: 6 }, listo);
    return res;
  };
  next();
}

const TIPOS = { '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
// Va antes de express.static, que sirve el archivo ya cambiado de nombre
function archivosComprimidos(dir) {
  const hay = new Set(fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => /\.(br|gz)$/.test(f)) : []);
  return (req, res, next) => {
    const nombre = req.path.slice(1), tipo = TIPOS[path.extname(nombre)];
    if (!tipo || (req.method !== 'GET' && req.method !== 'HEAD')) return next();
    const [como, fin] = acepta(req, 'br') && hay.has(`${nombre}.br`) ? ['br', '.br'] : acepta(req, 'gzip') && hay.has(`${nombre}.gz`) ? ['gzip', '.gz'] : [];
    res.vary('Accept-Encoding');
    if (como) { res.set({ 'Content-Encoding': como, 'Content-Type': tipo }); req.url = `/${nombre}${fin}`; }
    next();
  };
}

module.exports = { archivosComprimidos, comprimirRespuestas };
