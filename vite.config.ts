import { fileURLToPath, URL } from 'node:url'
import process from 'node:process'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  // '' loads every variable, not only VITE_*: REGISTRY_URL stays on the dev server side.
  const env = { ...loadEnv(mode, process.cwd(), ''), ...process.env }
  // The interface is served under a prefix (default /ui/): assets, links and the router follow it.
  const base = `/${(env.VITE_BASE_PATH || 'ui').replace(/^\/+|\/+$/g, '')}/`.replace(/^\/\/$/, '/')
  return {
    base,
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    server: {
      proxy: {
        '/api': {
          target: env.REGISTRY_URL || 'http://localhost:8077',
          rewrite: (path) => path.replace(/^\/api/, ''),
          changeOrigin: true,
          secure: false,
        },
      },
    },
  }
})
