import { fileURLToPath, URL } from 'node:url'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv } from 'vite'
import * as process from "node:process";

export default defineConfig(({mode}) => {
	const env = loadEnv(mode, process.cwd())
	return {
		plugins: [react(), tailwindcss()],
		resolve: {
			alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
		},
		server: {
			proxy: {
				'/api': {
					target: env.VITE_REGISTRY_URL || 'http://localhost:8077',
					rewrite: (path) => path.replace(/^\/api/, ''),
					changeOrigin: true,
					secure: false
				},
			},
		},
	}
})
