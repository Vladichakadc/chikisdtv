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
    async closeBundle() {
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

// Qué librería va en cada archivo. Las gráficas van aparte con todo lo que usan,
// y lo pequeño que usa toda la aplicación también: si comparten archivo, para
// iniciar sesión habría que descargar las gráficas.
const de = (id, ...nombres) => nombres.some(n => id.includes(`node_modules/${n}`))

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
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (de(id, 'react/', 'react-dom/', 'scheduler/')) return 'vendor-react'
            if (de(id, 'clsx/', 'tailwind-merge/', 'axios/')) return 'vendor-base'
            if (de(id, 'recharts/', 'd3-', 'victory-vendor/', '@reduxjs/', 'react-redux/', 'redux', 'reselect/', 'immer/', 'es-toolkit/', 'decimal.js-light/', 'eventemitter3/', 'internmap/', 'react-is/', 'tiny-invariant/', 'use-sync-external-store/')) return 'vendor-charts'
            if (id.includes('exceljs')) return 'vendor-excel'
            if (id.includes('react-router')) return 'vendor-router'
            if (id.includes('react')) return 'vendor-react'
          }
        },
      },
    },
  },
})
