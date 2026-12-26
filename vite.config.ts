import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  server: { port: 5196 },
  preview: { port: 4196 },
  build: { chunkSizeWarningLimit: 850 },
})
