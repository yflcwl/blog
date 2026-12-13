/// <reference types="vitest/config" />
import vue from '@vitejs/plugin-vue'
import UnoCSS from '@unocss/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [vue(), UnoCSS()],
  server: {
    // 开发时前端由 Vite 提供，接口请求转发给本机的后端
    proxy: {
      '/api': 'http://localhost:8080',
    },
  },
  test: {
    environment: 'jsdom',
  },
})
