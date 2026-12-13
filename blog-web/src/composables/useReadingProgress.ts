import { onBeforeUnmount, onMounted, ref } from 'vue'

/** 进度条的最小宽度。刚开始阅读时也显示一小段，让读者知道进度条在哪里。 */
export const MIN_PROGRESS_PERCENT = 4

/** 已滚动距离占可滚动距离的比例。文章不足一屏、没有可滚动的部分时为 100。 */
export function readingPercent(scrollY: number, scrollHeight: number, viewportHeight: number): number {
  const scrollable = scrollHeight - viewportHeight
  if (scrollable <= 0) {
    return 100
  }
  return Math.min(100, Math.max(MIN_PROGRESS_PERCENT, (scrollY / scrollable) * 100))
}

/** 页面滚动时更新阅读进度。只在文章页使用。 */
export function useReadingProgress() {
  const percent = ref(MIN_PROGRESS_PERCENT)

  function update() {
    percent.value = readingPercent(window.scrollY, document.documentElement.scrollHeight, window.innerHeight)
  }

  onMounted(() => {
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
  })
  onBeforeUnmount(() => {
    window.removeEventListener('scroll', update)
    window.removeEventListener('resize', update)
  })

  return { percent }
}
