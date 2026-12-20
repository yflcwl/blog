import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ThemeToggle from '../components/ThemeToggle.vue'
import { THEME_STORAGE_KEY, useThemeStore } from './theme'

const originalMatchMedia = window.matchMedia

function resetDocumentTheme() {
  document.documentElement.className = ''
  document.documentElement.style.removeProperty('color-scheme')
}

describe('深色模式', () => {
  beforeEach(() => {
    localStorage.clear()
    resetDocumentTheme()
    window.matchMedia = originalMatchMedia
    setActivePinia(createPinia())
  })

  afterEach(() => {
    vi.restoreAllMocks()
    localStorage.clear()
    resetDocumentTheme()
    window.matchMedia = originalMatchMedia
  })

  it('未保存偏好时跟随系统深色设置', () => {
    window.matchMedia = vi.fn().mockReturnValue({
      matches: true,
      media: '(prefers-color-scheme: dark)',
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }) as never

    const theme = useThemeStore()
    theme.init()

    expect(theme.isDark).toBe(true)
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    expect(document.documentElement.style.getPropertyValue('color-scheme')).toBe('dark')
  })

  it('切换主题后写入本地存储并更新根节点', () => {
    const theme = useThemeStore()
    theme.init()

    theme.toggle()

    expect(theme.isDark).toBe(true)
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')
    expect(document.documentElement.classList.contains('dark')).toBe(true)

    theme.toggle()

    expect(theme.isDark).toBe(false)
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light')
    expect(document.documentElement.classList.contains('dark')).toBe(false)
    expect(document.documentElement.style.getPropertyValue('color-scheme')).toBe('light')
  })

  it('初始化时读取已保存的深色偏好', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'dark')
    setActivePinia(createPinia())

    const theme = useThemeStore()
    theme.init()

    expect(theme.isDark).toBe(true)
    expect(document.documentElement.classList.contains('dark')).toBe(true)
  })

  it('点击切换按钮可以切换主题', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const wrapper = mount(ThemeToggle, { global: { plugins: [pinia] } })

    expect(wrapper.find('[data-theme-toggle]').attributes('aria-label')).toBe('切换到深色模式')

    await wrapper.find('[data-theme-toggle]').trigger('click')

    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')
    expect(wrapper.find('[data-theme-toggle]').attributes('aria-label')).toBe('切换到浅色模式')
  })
})
