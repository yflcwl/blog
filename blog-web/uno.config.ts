import { defineConfig, presetWind3 } from 'unocss'

// 字体和颜色照搬定稿原型中的主题配置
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
      inkHeading: '#1E293B',
      inkBody: '#475569',
      inkMuted: '#64748B',
    },
  },
})
