import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ElementPlus from 'element-plus'
import SearchModal from './SearchModal.vue'
import { getPosts, type PostSummary } from '../api/posts'
import { searchPosts } from '../api/search'
import { useSearchModal } from '../composables/useSearchModal'

vi.mock('../api/search', () => ({ searchPosts: vi.fn() }))
vi.mock('../api/posts', () => ({ getPosts: vi.fn() }))

const searchPostsMock = vi.mocked(searchPosts)
const getPostsMock = vi.mocked(getPosts)

const post: PostSummary = {
  id: '1',
  slug: 'first',
  title: '浅色毛玻璃配色手记',
  excerpt: '浅色磨砂玻璃的配色摘要',
  readMinutes: 6,
  likes: 0,
  featured: false,
  publishedAt: '2026-12-06T10:30:00',
  tags: [],
}

const modal = useSearchModal()

/** 本用例挂载的弹窗，用例结束后卸载，避免它继续响应快捷键。 */
let wrapper: ReturnType<typeof mount> | null = null

function mountModal() {
  wrapper = mount(SearchModal, { attachTo: document.body, global: { plugins: [ElementPlus] } })
  return wrapper
}

/** 弹窗是否处于可见（打开）状态。el-dialog 关闭后 overlay 为 display:none。 */
function isDialogOpen() {
  const overlay = wrapper!.find('.el-overlay')
  if (!overlay.exists()) return false
  return !(overlay.attributes('style') ?? '').includes('display: none')
}

async function typeKeyword(keyword: string) {
  // 弹窗打开后要等界面更新，输入框才存在
  await flushPromises()
  const input = wrapper!.find('input').element as HTMLInputElement
  input.value = keyword
  input.dispatchEvent(new Event('input'))
  await vi.advanceTimersByTimeAsync(300)
  await flushPromises()
}

describe('搜索弹窗', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    modal.close()
    searchPostsMock.mockReset()
    getPostsMock.mockReset()
    wrapper?.unmount()
    wrapper = null
    document.body.innerHTML = ''
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('打开后显示输入框并聚焦，按 ESC 关闭', async () => {
    mountModal()
    expect(isDialogOpen()).toBe(false)

    modal.open()
    await flushPromises()
    expect(isDialogOpen()).toBe(true)

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await flushPromises()
    expect(isDialogOpen()).toBe(false)
  })

  it('按 Cmd/Ctrl + K 打开', async () => {
    mountModal()

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }))
    await flushPromises()

    expect(isDialogOpen()).toBe(true)
  })

  it('没有输入时列出最新的文章，输入后请求搜索接口', async () => {
    getPostsMock.mockResolvedValue({ list: [post], page: 1, size: 10, total: 1 })
    searchPostsMock.mockResolvedValue([post])
    mountModal()

    modal.open()
    await flushPromises()
    expect(getPostsMock).toHaveBeenCalledTimes(1)

    await typeKeyword('玻璃')
    expect(searchPostsMock).toHaveBeenCalledWith('玻璃')
  })

  it('结果中高亮关键词', async () => {
    searchPostsMock.mockResolvedValue([post])
    const wrapper = mountModal()

    modal.open()
    await typeKeyword('玻璃')

    const marks = wrapper.findAll('mark.search-hl')
    expect(marks).toHaveLength(2)
    expect(marks[0].text()).toBe('玻璃')
  })

  it('点击结果后关闭弹窗，并通知外层打开这篇文章', async () => {
    searchPostsMock.mockResolvedValue([post])
    const wrapper = mountModal()

    modal.open()
    await typeKeyword('玻璃')
    await wrapper.find('[data-search-result]').trigger('click')

    expect(wrapper.emitted('select')).toEqual([[post]])
    await flushPromises()
    expect(isDialogOpen()).toBe(false)
  })

  it('没有结果时显示提示', async () => {
    searchPostsMock.mockResolvedValue([])
    const wrapper = mountModal()

    modal.open()
    await typeKeyword('不存在的词')

    expect(wrapper.text()).toContain('没有找到相关文章')
  })

  it('请求失败时显示失败的提示', async () => {
    searchPostsMock.mockRejectedValue(new Error('网络连接失败'))
    const wrapper = mountModal()

    modal.open()
    await typeKeyword('玻璃')

    expect(wrapper.text()).toContain('搜索失败')
  })
})
