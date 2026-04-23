import { defineConfig } from 'vite'

export default defineConfig({
  server: {
    // Bind to 0.0.0.0 so Docker can expose the port to the host
    host: '0.0.0.0',
    port: 5173,
    // Proxy API requests to the "api" Compose service.
    // Docker's internal DNS resolves the service name "api" automatically.
    proxy: {
      '/tasks':  { target: 'http://api:3001', changeOrigin: true },
      '/health': { target: 'http://api:3001', changeOrigin: true },
    },
  },
})
