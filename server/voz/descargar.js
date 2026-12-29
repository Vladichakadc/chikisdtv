// Descarga la voz mexicana de Chiki al construir la aplicación (npm run build).
// Es un archivo grande y no va en el repositorio. Si no se puede, la aplicación
// se construye igual y Chiki habla con la voz del equipo: nunca sale con error.
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const NOMBRE = 'vits-piper-es_MX-claude-high';
const URL_VOZ = `https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/${NOMBRE}.tar.bz2`;
// Solo se acepta exactamente el archivo que se probó
const SHA256 = 'ec33fb689c248fe64810aab564cba97babf0f506672cfd404928d46e751a4721';
const CARPETA = path.join(__dirname, 'modelo');

async function descargar() {
  if (fs.existsSync(path.join(CARPETA, 'tokens.txt'))) return 'La voz ya estaba descargada.';
  const r = await fetch(URL_VOZ, { signal: AbortSignal.timeout(180000) });
  if (!r.ok) throw new Error(`la descarga respondió ${r.status}`);
  const datos = Buffer.from(await r.arrayBuffer()), suma = crypto.createHash('sha256').update(datos).digest('hex');
  if (suma !== SHA256) throw new Error(`el archivo no es el esperado (${suma})`);
  const temporal = fs.mkdtempSync(path.join(os.tmpdir(), 'voz-'));
  try {
    const archivo = path.join(temporal, 'voz.tar.bz2');
    fs.writeFileSync(archivo, datos);
    execFileSync('tar', ['-xjf', archivo, '-C', temporal]);
    fs.rmSync(CARPETA, { recursive: true, force: true });
    fs.cpSync(path.join(temporal, NOMBRE), CARPETA, { recursive: true });
  } finally { fs.rmSync(temporal, { recursive: true, force: true }); }
  return `Voz descargada (${Math.round(datos.length / 1048576)} MB).`;
}

if (require.main === module) descargar().then(t => console.log(`[VOZ] ${t}`), e => console.warn(`[VOZ] No se instaló: ${e.message}. Se usará la voz de cada equipo.`));

module.exports = { CARPETA, descargar };
