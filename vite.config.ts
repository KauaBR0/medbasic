import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'charts', test: /[\\/]node_modules[\\/](recharts|d3-)/ },
            { name: 'question-bank-aulas', test: /[\\/]src[\\/]data[\\/]questions[\\/]aulas/, priority: 2 },
            { name: 'question-bank', test: /[\\/]src[\\/]data[\\/]questions[\\/]/, priority: 1 },
          ],
        },
      },
    },
  },
})
