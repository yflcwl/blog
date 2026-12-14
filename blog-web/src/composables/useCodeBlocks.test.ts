import { mount } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ElMessage } from 'element-plus'
import { useCodeBlocks } from './useCodeBlocks'
import { copyText } from '../utils/clipboard'

vi.mock('../utils/clipboard', () => ({ copyText: vi.fn() }))
vi.mock('element-plus', () => ({
  ElMessage: vi.fn(),
}))

const copyTextMock = vi.mocked(copyText)
const ElMessageMock = vi.mocked(ElMessage)

/** 一段正文，articleRef 指向放正文的位置，html 的值变化时正文重新显示。 */
function mountCodeBlocks(html: string) {
  const article = ref<HTMLElement | null>(null)
  const content = ref('')
  const wrapper = mount(
    defineComponent({
      setup() {
        useCodeBlocks(article, content)
        return () => h('article', { ref: article }, [h('div', { innerHTML: content.value })])
      },
    }),
  )
  content.value = html
  return wrapper
}

const CODE = '<pre><code class="language-css">body { color: red; }</code></pre>'

describe('正文中的代码块', () => {
  beforeEach(() => {
    copyTextMock.mockReset()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('正文显示后，每个代码块外面都有带语言名和复制按钮的标题栏', async () => {
    const wrapper = mountCodeBlocks(CODE)
    await vi.waitFor(() => expect(wrapper.find('.code-block-wrap').exists()).toBe(true))

    const header = wrapper.find('.code-block-header')
    expect(header.text()).toContain('css')
    expect(wrapper.find('.code-block-wrap pre code').html()).toContain('hljs-')
  })

  it('没有写语言的代码块不高亮，标题栏里只有复制按钮', async () => {
    const wrapper = mountCodeBlocks('<pre><code>plain text</code></pre>')
    await vi.waitFor(() => expect(wrapper.find('.code-block-wrap').exists()).toBe(true))

    expect(wrapper.find('.code-block-header').text()).toBe('复制')
    expect(wrapper.find('pre code').html()).not.toContain('hljs-')
  })

  it('点击复制按钮后复制代码并提示成功，按钮文字稍后恢复', async () => {
    vi.useFakeTimers()
    copyTextMock.mockResolvedValue(true)
    const wrapper = mountCodeBlocks(CODE)
    await vi.waitFor(() => expect(wrapper.find('.code-block-wrap').exists()).toBe(true))

    await wrapper.find('button[data-copy-code]').trigger('click')
    await vi.advanceTimersByTimeAsync(0)

    expect(copyTextMock).toHaveBeenCalledWith('body { color: red; }')
    expect(ElMessageMock).toHaveBeenCalledWith({ message: '代码已复制到剪贴板', type: 'success', grouping: true, duration: 2200 })
    expect(wrapper.find('button[data-copy-code]').text()).toBe('已复制')

    await vi.advanceTimersByTimeAsync(2000)
    expect(wrapper.find('button[data-copy-code]').text()).toBe('复制')
  })

  it('复制失败时提示失败', async () => {
    copyTextMock.mockResolvedValue(false)
    const wrapper = mountCodeBlocks(CODE)
    await vi.waitFor(() => expect(wrapper.find('.code-block-wrap').exists()).toBe(true))

    await wrapper.find('button[data-copy-code]').trigger('click')
    await vi.waitFor(() => expect(ElMessageMock).toHaveBeenCalledWith({ message: '复制失败', type: 'error', grouping: true, duration: 2200 }))
  })
})
