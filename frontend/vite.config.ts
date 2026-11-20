import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: true,
    // En desarrollo, /jf apunta a Jellyfin (igual que Caddy en producción)
    proxy: {
      '/jf': {
        target: process.env.JELLYFIN_URL ?? 'http://localhost:8096',
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/jf/, ''),
      },
      '/upload': {
        target: process.env.UPLOADER_URL ?? 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
})
