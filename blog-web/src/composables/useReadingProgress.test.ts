import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MIN_PROGRESS_PERCENT, readingPercent, useReadingProgress } from './useReadingProgress'

describe('阅读进度', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('文章不足一屏时进度为 100%', () => {
    expect(readingPercent(0, 800, 900)).toBe(100)
  })

  it('刚开始阅读时保留最小的可见宽度', () => {
    expect(readingPercent(0, 5000, 1000)).toBe(MIN_PROGRESS_PERCENT)
  })

  it('滚动到中间时为一半', () => {
    expect(readingPercent(2000, 5000, 1000)).toBe(50)
  })

  it('页面滚动和尺寸变化时更新进度', async () => {
    let progress: ReturnType<typeof useReadingProgress> | null = null
    const wrapper = mount(
      defineComponent({
        setup() {
          progress = useReadingProgress()
          return () => h('div')
        },
      }),
    )
    vi.spyOn(document.documentElement, 'scrollHeight', 'get').mockReturnValue(4000)
    vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(1000)
    vi.spyOn(window, 'scrollY', 'get').mockReturnValue(1500)

    window.dispatchEvent(new Event('scroll'))
    expect(progress!.percent.value).toBe(50)

    wrapper.unmount()
  })
})
