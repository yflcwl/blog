/// <reference types="vitest/config" />
import vue from '@vitejs/plugin-vue'
import UnoCSS from '@unocss/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [vue(), UnoCSS()],
  server: {
    // 开发时前端由 Vite 提供，接口请求转发给本机的后端
    proxy: {
      '/api': 'http://localhost:8172',
      '/rss.xml': {
        target: 'http://localhost:8172',
        rewrite: () => '/api/distribution/rss.xml',
      },
      '/sitemap.xml': {
        target: 'http://localhost:8172',
        rewrite: () => '/api/distribution/sitemap.xml',
      },
      '/robots.txt': {
        target: 'http://localhost:8172',
        rewrite: () => '/api/distribution/robots.txt',
      },
    },
  },
  test: {
    environment: 'jsdom',
  },
})
