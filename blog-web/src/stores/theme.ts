import { computed, ref } from 'vue'
import { defineStore } from 'pinia'

export type ThemeMode = 'light' | 'dark'

export const THEME_STORAGE_KEY = 'blog.theme'

function readStoredTheme(): ThemeMode | null {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY)
    return stored === 'light' || stored === 'dark' ? stored : null
  } catch {
    return null
  }
}

function systemTheme(): ThemeMode {
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches === true ? 'dark' : 'light'
}

function applyTheme(mode: ThemeMode) {
  document.documentElement.classList.toggle('dark', mode === 'dark')
  document.documentElement.style.setProperty('color-scheme', mode)
}

export const useThemeStore = defineStore('theme', () => {
  const stored = readStoredTheme()
  const mode = ref<ThemeMode>(
    stored ?? (document.documentElement.classList.contains('dark') ? 'dark' : systemTheme()),
  )
  const isDark = computed(() => mode.value === 'dark')

  let mediaQuery: MediaQueryList | null = null
  let listening = false

  function onSystemThemeChange(event: MediaQueryListEvent) {
    if (readStoredTheme()) return
    mode.value = event.matches ? 'dark' : 'light'
    applyTheme(mode.value)
  }

  function init() {
    applyTheme(mode.value)
    if (listening || typeof window.matchMedia !== 'function') return
    mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
    mediaQuery.addEventListener?.('change', onSystemThemeChange)
    listening = true
  }

  function setMode(next: ThemeMode) {
    mode.value = next
    applyTheme(next)
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next)
    } catch {
      // 隐私模式等场景下无法持久化时，仍允许本次会话切换主题
    }
  }

  function toggle() {
    setMode(mode.value === 'dark' ? 'light' : 'dark')
  }

  return { mode, isDark, init, setMode, toggle }
})
