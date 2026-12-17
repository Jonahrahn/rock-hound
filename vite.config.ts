import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

/**
 * Emits sw.js from src/sw/service-worker.js with the list of files to
 * precache, and a version that changes whenever the build output does.
 */
function serviceWorker(): Plugin {
  return {
    name: 'rock-hound-service-worker',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const built = Object.keys(bundle).filter((f) => !f.endsWith('.map') && f !== 'index.html')
      const files = [
        './',
        ...built.map((f) => `./${f}`),
        './manifest.webmanifest',
        './favicon.svg',
        './icons/icon-192.png',
        // The USGS index, so records load offline even if it was fetched before the worker took over.
        // CI builds without the USGS data, and a missing file would make the whole install fail.
        ...(existsSync('public/data/mrds-index.json') ? ['./data/mrds-index.json'] : []),
      ]
      const template = readFileSync('src/sw/service-worker.js', 'utf8')
      // Changes when the app, the precache list or the worker itself changes
      const version = createHash('sha256')
        .update([...files].sort().join('|'))
        .update(template)
        .digest('hex')
        .slice(0, 12)
      const source = template
        .replace("'__VERSION__'", JSON.stringify(version))
        .replace('self.__PRECACHE__', JSON.stringify(files))
      this.emitFile({ type: 'asset', fileName: 'sw.js', source })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  // Relative base so the build works at any path (e.g. GitHub Pages project sites)
  base: './',
  plugins: [react(), serviceWorker()],
  build: {
    rolldownOptions: {
      output: {
        // React and Leaflet change rarely, so give them their own long-cached chunk
        codeSplitting: {
          groups: [{ name: 'vendor', test: /node_modules/ }],
        },
      },
    },
  },
})
