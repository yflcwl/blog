import { defineConfig, presetWind3 } from 'unocss'

// 全局主题配置：雾面海盐蓝护眼极简美学
export default defineConfig({
  presets: [presetWind3()],
  theme: {
    fontFamily: {
      sans: '"Inter", "PingFang SC", "Microsoft YaHei", "Noto Sans SC", system-ui, sans-serif',
      mono: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
    },
    colors: {
      glacierPrimary: '#05A5FA',
      glacierSecondary: '#66D4C8',
      inkHeading: '#0F172A',
      inkBody: '#334155',
      inkMuted: '#64748B',
    },
  },
})
