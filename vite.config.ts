import { defineConfig } from 'vite'

const backend = process.env.VITE_DEV_PROXY_TARGET || 'http://localhost:3001'

export default defineConfig({
  server: {
    port: 5173,
    // Local playground: allow ngrok / tunnel Host headers
    allowedHosts: true,
    proxy: {
      '/api': {
        target: backend,
        changeOrigin: true,
      },
      '/webhooks': {
        target: backend,
        changeOrigin: true,
      },
      '/auth': {
        target: backend,
        changeOrigin: true,
      },
      '/socket.io': {
        target: backend,
        changeOrigin: true,
        ws: true,
      },
    },
  },
})
