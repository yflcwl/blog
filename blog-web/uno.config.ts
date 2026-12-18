import { defineConfig, presetWind3 } from 'unocss'

export default defineConfig({
  presets: [presetWind3()],
  theme: {
    fontFamily: {
      sans: '"Segoe UI", "PingFang SC", "Microsoft YaHei", "Noto Sans SC", system-ui, sans-serif',
      mono: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
    },
    colors: {
      glacierPrimary: '#245edb',
      glacierSecondary: '#7ea7ed',
      inkHeading: '#122542',
      inkBody: '#364862',
      inkMuted: '#60718a',
    },
  },
})
