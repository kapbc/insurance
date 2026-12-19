import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// 前端开发端口固定 5173，/api 代理到 FastAPI 后端（默认 8001）
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const target = env.VITE_API_PROXY_TARGET || 'http://127.0.0.1:8001'

  return {
    plugins: [react()],
    server: {
      port: 5173,
      strictPort: false,
      proxy: {
        '/api': {
          target,
          changeOrigin: true,
        },
      },
    },
  }
})
