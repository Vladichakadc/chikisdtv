// Proceso aparte que convierte texto en audio. Va separado para no frenar al
// servidor y para devolver la memoria al cerrarse cuando nadie lo usa.
const fs = require('fs');
const path = require('path');
const { CARPETA } = require('./descargar');
const { aWav } = require('./wav');

const sherpa = require('sherpa-onnx-node');
const modelo = fs.readdirSync(CARPETA).find(f => f.endsWith('.onnx'));
const voz = new sherpa.OfflineTts({
  model: { vits: { model: path.join(CARPETA, modelo), tokens: path.join(CARPETA, 'tokens.txt'), dataDir: path.join(CARPETA, 'espeak-ng-data') }, numThreads: 2, provider: 'cpu', debug: false },
  maxNumSentences: 1,
});

process.on('message', ({ id, texto }) => {
  try {
    const { samples, sampleRate } = voz.generate({ text: texto, sid: 0, speed: 1 });
    process.send({ id, wav: aWav(samples, sampleRate) });
  } catch { process.send({ id, error: true }); }
});
process.on('disconnect', () => process.exit(0));
