import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/ · https://vitest.dev/config/
export default defineConfig({
  plugins: [react()],
  // Backend (uvicorn) na porcie 8000 – przeglądarka łączy się z /ws na tym samym adresie co strona.
  server: { proxy: { '/ws': { target: 'ws://127.0.0.1:8000', ws: true } } },
  test: {
    env: { VITE_ASSISTANT: 'mock' },
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
  },
})
