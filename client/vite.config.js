import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { readFile, readdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { promisify } from 'node:util'
import { brotliCompress, constants, gzip } from 'node:zlib'

// Cada archivo de la aplicación queda también comprimido: el celular descarga
// mucho menos. Los elige server/middleware/comprimir.js.
const GRANDE = 1024 * 1024
function comprimir() {
  let dir
  return {
    name: 'chikisdtv-comprimir',
    apply: 'build',
    configResolved(c) { dir = path.resolve(c.root, c.build.outDir, c.build.assetsDir) },
    // writeBundle solo corre si se construyó: con closeBundle, un error quedaba tapado
    async writeBundle() {
      const archivos = (await readdir(dir)).filter(f => /\.(js|css)$/.test(f))
      await Promise.all(archivos.map(async (f) => {
        const datos = await readFile(path.join(dir, f))
        if (datos.length < 1024) return
        const calidad = datos.length > GRANDE ? 9 : 11
        await writeFile(path.join(dir, `${f}.br`), await promisify(brotliCompress)(datos, { params: { [constants.BROTLI_PARAM_QUALITY]: calidad } }))
        await writeFile(path.join(dir, `${f}.gz`), await promisify(gzip)(datos, { level: 9 }))
      }))
    },
  }
}

// Qué librería va en cada archivo. Cada grupo se lleva también lo que usa, así que
// el orden importa: React y lo pequeño van primero. Si no, quedan en el archivo de
// las gráficas y habría que descargarlas para iniciar sesión.
const libreria = (...nombres) => new RegExp(`[\\\\/]node_modules[\\\\/](?:${nombres.join('|')})`)
const GRUPOS = [
  { name: 'vendor-react', test: libreria('react[\\\\/]', 'react-dom[\\\\/]', 'scheduler[\\\\/]') },
  { name: 'vendor-base', test: libreria('clsx[\\\\/]', 'tailwind-merge[\\\\/]', 'axios[\\\\/]') },
  { name: 'vendor-router', test: libreria('react-router') },
  { name: 'vendor-iconos', test: libreria('lucide-react[\\\\/]') },
  { name: 'vendor-charts', test: libreria('recharts[\\\\/]', 'd3-', 'victory-vendor[\\\\/]') },
].map((g, i, l) => ({ ...g, priority: (l.length - i) * 10 }))

export default defineConfig({
  plugins: [react(), comprimir()],
  server: {
    port: 5174,
    proxy: {
      '/api': {
        target: 'http://localhost:4000',
        changeOrigin: true
      }
    }
  },
  build: {
    // Separa las librerías pesadas en chunks propios: el navegador las cachea
    // entre despliegues y la carga inicial en móvil baja drásticamente.
    rollupOptions: {
      output: {
        codeSplitting: { groups: GRUPOS },
      },
    },
  },
})
