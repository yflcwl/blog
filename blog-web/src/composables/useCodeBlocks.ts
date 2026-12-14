import hljs from 'highlight.js/lib/common'
import { nextTick, onBeforeUnmount, watch, type Ref } from 'vue'
import { copyText } from '../utils/clipboard'
import { showToast } from './useToast'

/** 复制成功后按钮上显示“已复制”的时间。 */
const COPIED_LABEL_MS = 1600

const COPY_BUTTON_CLASS =
  'text-xs px-2.5 py-1 rounded-md bg-white hover:text-glacierPrimary border border-slate-200/80 text-inkMuted transition-colors cursor-pointer'

const LANGUAGE_CLASS = /(?:^|\s)language-([\w-]+)/

/** 代码标签上的语言，来自 Markdown 代码块的标记，例如 ```css。没有写语言时返回 null。 */
function languageOf(code: HTMLElement): string | null {
  return code.className.match(LANGUAGE_CLASS)?.[1] ?? null
}

/**
 * 正文来自接口返回的整段 HTML，代码块是其中的 pre 元素。正文显示到页面上之后做两件事：
 * 给代码上色；在每个代码块外面套上原型的标题栏（语言名和复制按钮）。
 */
export function useCodeBlocks(article: Ref<HTMLElement | null>, html: Ref<string>) {
  /** 复制按钮恢复原文字的计时器，卸载时清理。 */
  let restoreTimer: number | undefined
  let clickListenerAttached = false

  function enhance() {
    const root = article.value
    if (!root) {
      return
    }
    if (!clickListenerAttached) {
      // 标题栏里的按钮是直接创建的页面元素，所以在正文容器上统一处理点击
      root.addEventListener('click', onClick)
      clickListenerAttached = true
    }
    for (const pre of root.querySelectorAll<HTMLPreElement>('pre')) {
      const code = pre.querySelector<HTMLElement>('code')
      if (!code) {
        continue
      }
      const language = languageOf(code)
      if (language && hljs.getLanguage(language)) {
        code.innerHTML = hljs.highlight(code.textContent ?? '', { language }).value
      }

      const wrap = document.createElement('div')
      wrap.className = 'code-block-wrap'
      const header = document.createElement('div')
      header.className = 'code-block-header'
      if (language) {
        const label = document.createElement('span')
        label.className = 'font-mono text-xs text-inkMuted'
        label.textContent = language
        header.append(label)
      }
      const button = document.createElement('button')
      button.type = 'button'
      button.className = COPY_BUTTON_CLASS
      button.dataset.copyCode = ''
      button.textContent = '复制'
      header.append(button)
      pre.before(wrap)
      wrap.append(header, pre)
    }
  }

  async function copy(button: HTMLButtonElement) {
    const code = button.closest('.code-block-wrap')?.querySelector('pre code')
    if (!code) {
      return
    }
    const copied = await copyText(code.textContent ?? '')
    showToast(copied ? '代码已复制到剪贴板' : '复制失败', copied ? 'success' : 'error')
    if (!copied) {
      return
    }
    button.textContent = '已复制'
    button.classList.add('text-glacierPrimary')
    window.clearTimeout(restoreTimer)
    restoreTimer = window.setTimeout(() => {
      button.textContent = '复制'
      button.classList.remove('text-glacierPrimary')
    }, COPIED_LABEL_MS)
  }

  function onClick(event: Event) {
    const button = (event.target as Element | null)?.closest<HTMLButtonElement>('button[data-copy-code]')
    if (button) {
      void copy(button)
    }
  }

  watch(
    html,
    async () => {
      // 等正文显示到页面上之后再处理其中的代码块
      await nextTick()
      enhance()
    },
    { immediate: true },
  )

  onBeforeUnmount(() => {
    window.clearTimeout(restoreTimer)
    article.value?.removeEventListener('click', onClick)
  })
}
