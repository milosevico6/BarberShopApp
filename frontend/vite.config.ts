/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Backend (dotnet run --launch-profile https). Promeni ako koristiš drugi port.
const BACKEND_URL = process.env.BACKEND_URL ?? 'https://localhost:7001'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 5173,
    strictPort: true,
    // Isti origin za frontend i API → nema CORS-a, refresh cookie radi normalno.
    proxy: {
      '/api': { target: BACKEND_URL, changeOrigin: true, secure: false },
      '/hubs': { target: BACKEND_URL, changeOrigin: true, secure: false, ws: true },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
    restoreMocks: true,
  },
})
