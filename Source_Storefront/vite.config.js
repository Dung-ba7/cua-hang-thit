import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [react(), tailwindcss()],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    server: {
      port: 5174,
      // Storefront gọi "/api/..." → chuyển tiếp sang Source_BE (mặc định http://localhost:4000)
      proxy: { '/api': { target: env.VITE_API_TARGET || 'http://localhost:4000', changeOrigin: true } },
    },
  }
})
