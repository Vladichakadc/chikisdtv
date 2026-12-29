// Muestras de -1 a 1 → archivo WAV de 16 bits, que todo navegador reproduce
function aWav(muestras, hz) {
  const b = Buffer.alloc(44 + muestras.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(b.length - 8, 4); b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(hz, 24); b.writeUInt32LE(hz * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36); b.writeUInt32LE(muestras.length * 2, 40);
  for (let i = 0; i < muestras.length; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, muestras[i])) * 32767), 44 + i * 2);
  return b;
}

module.exports = { aWav };
