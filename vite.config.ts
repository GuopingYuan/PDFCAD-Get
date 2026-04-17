import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 3000,
    proxy: {
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true,
        timeout: 600000,       // 600 秒，适应 OCR 长时间处理
        proxyTimeout: 600000,  // proxy 等待后端响应的超时
      },
    },
  },
  optimizeDeps: {
    // pdfjs-dist 的主包需要预构建，但 worker 不能被预构建
    include: ['pdfjs-dist'],
    exclude: ['pdfjs-dist/build/pdf.worker.min.js'],
  },
  worker: {
    format: 'es',
  },
})
