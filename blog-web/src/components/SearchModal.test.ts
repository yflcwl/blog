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

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

/** 弹窗是否处于可见（打开）状态。el-dialog 关闭后 overlay 为 display:none。 */
function isDialogOpen() {
  const overlay = wrapper!.find('.el-overlay')
  if (!overlay.exists()) return false
  return !(overlay.attributes('style') ?? '').includes('display: none')
}

async function inputKeyword(keyword: string) {
  // 弹窗打开后要等界面更新，输入框才存在
  await flushPromises()
  const input = wrapper!.find('input').element as HTMLInputElement
  input.value = keyword
  input.dispatchEvent(new Event('input'))
  await flushPromises()
}

async function typeKeyword(keyword: string) {
  await inputKeyword(keyword)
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

  it('慢请求期间显示加载状态，不闪空态', async () => {
    getPostsMock.mockResolvedValue({ list: [], page: 1, size: 10, total: 0 })
    const pending = deferred<PostSummary[]>()
    searchPostsMock.mockReturnValue(pending.promise)
    const wrapper = mountModal()

    modal.open()
    await flushPromises()
    await inputKeyword('玻璃')
    await vi.advanceTimersByTimeAsync(300)
    await flushPromises()

    expect(wrapper.text()).not.toContain('没有找到相关文章')
    expect(wrapper.find('[data-search-result]').exists()).toBe(false)

    pending.resolve([post])
    await flushPromises()
    expect(wrapper.text()).toContain(post.title)
  })

  it('只有最新请求成功且零条时才显示空态', async () => {
    getPostsMock.mockResolvedValue({ list: [], page: 1, size: 10, total: 0 })
    const pending = deferred<PostSummary[]>()
    searchPostsMock.mockReturnValue(pending.promise)
    const wrapper = mountModal()

    modal.open()
    await flushPromises()
    await inputKeyword('不存在的词')
    await vi.advanceTimersByTimeAsync(300)
    await flushPromises()
    expect(wrapper.text()).not.toContain('没有找到相关文章')

    pending.resolve([])
    await flushPromises()
    expect(wrapper.text()).toContain('没有找到相关文章')
  })

  it('输入 A 后改输入 B，B 先返回时只显示 B，A 迟到不覆盖', async () => {
    getPostsMock.mockResolvedValue({ list: [], page: 1, size: 10, total: 0 })
    const resultA = deferred<PostSummary[]>()
    const resultB = deferred<PostSummary[]>()
    searchPostsMock.mockImplementation(keyword => (keyword === 'A' ? resultA.promise : resultB.promise))
    const wrapper = mountModal()

    modal.open()
    await flushPromises()
    await inputKeyword('A')
    await vi.advanceTimersByTimeAsync(300)
    expect(searchPostsMock).toHaveBeenCalledWith('A')
    await inputKeyword('B')
    await vi.advanceTimersByTimeAsync(300)
    expect(searchPostsMock).toHaveBeenCalledWith('B')

    const postB: PostSummary = { ...post, id: '2', slug: 'second', title: 'B 的结果', excerpt: 'B 摘要' }
    const postA: PostSummary = { ...post, id: '3', slug: 'third', title: 'A 的结果', excerpt: 'A 摘要' }
    resultB.resolve([postB])
    await flushPromises()
    expect(wrapper.text()).toContain('B 的结果')

    resultA.resolve([postA])
    await flushPromises()
    expect(wrapper.text()).toContain('B 的结果')
    expect(wrapper.text()).not.toContain('A 的结果')
  })

  it('输入变化后旧请求立即失效，即使新请求尚未发出也不显示旧结果', async () => {
    getPostsMock.mockResolvedValue({ list: [], page: 1, size: 10, total: 0 })
    const resultA = deferred<PostSummary[]>()
    const resultB = deferred<PostSummary[]>()
    searchPostsMock.mockImplementation(keyword => (keyword === 'A' ? resultA.promise : resultB.promise))
    const wrapper = mountModal()

    modal.open()
    await flushPromises()
    await inputKeyword('A')
    await vi.advanceTimersByTimeAsync(300)
    expect(searchPostsMock).toHaveBeenCalledWith('A')

    await inputKeyword('B')
    resultA.resolve([{ ...post, id: '3', slug: 'third', title: 'A 的结果', excerpt: 'A 摘要' }])
    await flushPromises()
    expect(wrapper.text()).not.toContain('A 的结果')
    expect(wrapper.text()).not.toContain('没有找到相关文章')

    await vi.advanceTimersByTimeAsync(300)
    expect(searchPostsMock).toHaveBeenCalledWith('B')
    resultB.resolve([{ ...post, id: '2', slug: 'second', title: 'B 的结果', excerpt: 'B 摘要' }])
    await flushPromises()
    expect(wrapper.text()).toContain('B 的结果')
  })

  it('连续输入时只搜索最后一次输入并取消待执行的旧计时器', async () => {
    getPostsMock.mockResolvedValue({ list: [], page: 1, size: 10, total: 0 })
    searchPostsMock.mockResolvedValue([])
    mountModal()

    modal.open()
    await flushPromises()
    await inputKeyword('A')
    await inputKeyword('AB')
    await inputKeyword('ABC')
    await vi.advanceTimersByTimeAsync(300)
    await flushPromises()

    expect(searchPostsMock).toHaveBeenCalledTimes(1)
    expect(searchPostsMock).toHaveBeenCalledWith('ABC')
  })

  it('失败时清除旧结果并显示失败与重试，重试当前关键词恢复', async () => {
    getPostsMock.mockResolvedValue({ list: [], page: 1, size: 10, total: 0 })
    searchPostsMock.mockResolvedValueOnce([post])
    const wrapper = mountModal()

    modal.open()
    await flushPromises()
    await typeKeyword('玻璃')
    expect(wrapper.findAll('[data-search-result]')).toHaveLength(1)

    searchPostsMock.mockRejectedValueOnce(new Error('网络连接失败'))
    await typeKeyword('失败词')
    expect(wrapper.text()).toContain('搜索失败')
    expect(wrapper.findAll('[data-search-result]')).toHaveLength(0)
    expect(wrapper.text()).not.toContain(post.title)

    const retry = wrapper.findAll('button').find(button => button.text().includes('重试'))
    expect(retry).toBeTruthy()
    searchPostsMock.mockResolvedValueOnce([post])
    await retry!.trigger('click')
    await flushPromises()
    expect(searchPostsMock).toHaveBeenLastCalledWith('失败词')
    expect(wrapper.findAll('[data-search-result]')).toHaveLength(1)
    expect(wrapper.text()).toContain(post.title)
    expect(wrapper.text()).not.toContain('搜索失败')
  })

  it('关闭弹窗后迟到的响应不会更新状态', async () => {
    getPostsMock.mockResolvedValue({ list: [], page: 1, size: 10, total: 0 })
    const pending = deferred<PostSummary[]>()
    searchPostsMock.mockReturnValue(pending.promise)
    const wrapper = mountModal()

    modal.open()
    await flushPromises()
    await inputKeyword('玻璃')
    await vi.advanceTimersByTimeAsync(300)
    modal.close()
    await flushPromises()
    pending.resolve([post])
    await flushPromises()

    expect(wrapper.find('[data-search-result]').exists()).toBe(false)
    expect(wrapper.text()).not.toContain(post.title)
  })

  it('清空关键词时清空结果与状态并取消旧请求和待执行搜索', async () => {
    getPostsMock.mockResolvedValue({ list: [], page: 1, size: 10, total: 0 })
    searchPostsMock.mockResolvedValue([post])
    const wrapper = mountModal()

    modal.open()
    await flushPromises()
    await typeKeyword('玻璃')
    expect(wrapper.findAll('[data-search-result]')).toHaveLength(1)
    searchPostsMock.mockClear()

    await inputKeyword('')
    expect(wrapper.findAll('[data-search-result]')).toHaveLength(0)
    expect(wrapper.text()).not.toContain('没有找到相关文章')
    await vi.advanceTimersByTimeAsync(500)
    await flushPromises()
    expect(searchPostsMock).not.toHaveBeenCalled()
    expect(getPostsMock).toHaveBeenCalledTimes(1)

    const pending = deferred<PostSummary[]>()
    searchPostsMock.mockReturnValue(pending.promise)
    await inputKeyword('延迟词')
    await vi.advanceTimersByTimeAsync(300)
    await inputKeyword('')
    pending.resolve([post])
    await flushPromises()
    expect(wrapper.find('[data-search-result]').exists()).toBe(false)
    expect(wrapper.text()).not.toContain(post.title)
  })
})
