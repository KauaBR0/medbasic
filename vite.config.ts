import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig(({ mode }) => ({
  // GitHub Pages project site: https://nayr-rc.github.io/medbasic/
  // Production build (and preview) use the /medbasic/ subpath; dev stays at /.
  base: mode === 'production' ? '/medbasic/' : '/',
  plugins: [react(), tailwindcss()],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            // Only the question bank gets a manual group: it is large and loaded on demand.
            // (No group for recharts: grouping it pulled the shared React runtime into a preloaded chunk.)
            { name: 'question-bank-aulas', test: /[\\/]src[\\/]data[\\/]questions[\\/]aulas/, priority: 2 },
            { name: 'question-bank', test: /[\\/]src[\\/]data[\\/]questions[\\/]/, priority: 1 },
          ],
        },
      },
    },
  },
}))
