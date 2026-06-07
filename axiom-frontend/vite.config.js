import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// In Docker, the backend service is named "api"; locally it's 127.0.0.1
const backendTarget = process.env.VITE_API_TARGET || 'http://127.0.0.1:8000'

export default defineConfig({
  plugins: [react()],
  cacheDir: '/tmp/vite-axiom-cache',
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: backendTarget,
        changeOrigin: true,
      },
    },
  },
})
