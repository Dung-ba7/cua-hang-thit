import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [react(), tailwindcss()],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)), '@freshmeat/clearance': fileURLToPath(new URL('../shared/clearance.mjs', import.meta.url)) } },
    server: {
      host: true,
      port: 5173,
      strictPort: true,
      fs: { allow: [fileURLToPath(new URL('.', import.meta.url)), fileURLToPath(new URL('../shared', import.meta.url))] },
      // FE gọi "/api/..." → chuyển sang BE (mặc định http://localhost:4000). Đổi bằng biến VITE_API_TARGET trong file .env của FE.
      proxy: { '/api': { target: env.VITE_API_TARGET || 'http://localhost:4000', changeOrigin: true } },
    },
  }
})
