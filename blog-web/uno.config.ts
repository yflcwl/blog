import { defineConfig, presetWind3 } from 'unocss'

export default defineConfig({
  presets: [presetWind3()],
  theme: {
    fontFamily: {
      sans: '"Segoe UI", "PingFang SC", "Microsoft YaHei", "Noto Sans SC", system-ui, sans-serif',
      mono: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
    },
    colors: {
      glacierPrimary: 'rgb(var(--color-primary-rgb))',
      glacierSecondary: 'rgb(var(--glacier-secondary-rgb))',
      inkHeading: 'rgb(var(--text-heading-rgb))',
      inkBody: 'rgb(var(--text-body-rgb))',
      inkMuted: 'rgb(var(--text-muted-rgb))',
    },
  },
})
