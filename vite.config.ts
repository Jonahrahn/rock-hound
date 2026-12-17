import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  // Relative base so the build works at any path (e.g. GitHub Pages project sites)
  base: './',
  plugins: [react()],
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
