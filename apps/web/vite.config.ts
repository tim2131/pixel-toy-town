import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5174,
    // 開發時把 /api 轉給後端（Docker 開發環境由 API_URL 指到 api 容器）
    proxy: { '/api': { target: process.env.API_URL ?? 'http://localhost:4300', changeOrigin: true } },
    // Docker 掛載 Windows／macOS 資料夾時收不到檔案變更通知，改用輪詢
    watch: process.env.DOCKER_POLL ? { usePolling: true, interval: 300 } : undefined,
  },
  css: { preprocessorOptions: { scss: { quietDeps: true, silenceDeprecations: ['import', 'global-builtin', 'color-functions', 'mixed-decls', 'if-function'] } } },
  build: {
    rollupOptions: {
      output: {
        // 第三方套件獨立成檔：網站更新時瀏覽器不用重新下載 React／驗證函式庫（長期快取）
        manualChunks(id) {
          if (!id.includes('node_modules')) return
          if (/[\\/](react|react-dom|scheduler)[\\/]/.test(id)) return 'react'
          if (/[\\/]react-router/.test(id)) return 'router'
          if (/[\\/]zod[\\/]/.test(id)) return 'zod'
          return 'vendor'
        },
      },
    },
  },
})
