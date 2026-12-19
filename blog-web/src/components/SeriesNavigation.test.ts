import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import SeriesNavigation from './SeriesNavigation.vue'
import { getSeriesDetail, type SeriesChapter, type SeriesDetail } from '../api/series'
import { ApiError } from '../api/http'

vi.mock('../api/series', () => ({
  getSeriesList: vi.fn(),
  getSeriesDetail: vi.fn(),
}))

const getSeriesDetailMock = vi.mocked(getSeriesDetail)
const Stub = { render: () => null }

let wrapper: VueWrapper | null = null

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

function chapter(id: string, slug: string, title: string): SeriesChapter {
  return { id, slug, title }
}

function detail(slug: string, chapters: SeriesChapter[]): SeriesDetail {
  return {
    name: `${slug} 专栏`,
    slug,
    intro: `${slug} 简介`,
    chapterCount: chapters.length,
    chapters,
  }
}

async function createTestRouter() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'home', component: Stub },
      { path: '/series/:slug', name: 'series-detail', component: Stub },
      { path: '/posts/:slug', name: 'post', component: Stub },
    ],
  })
  await router.push('/posts/current?series=java')
  await router.isReady()
  return router
}

async function mountNavigation(props: { seriesSlug?: string | null; postId?: string | null }) {
  const router = await createTestRouter()
  wrapper = mount(SeriesNavigation, {
    props,
    attachTo: document.body,
    global: { plugins: [router] },
  })
  await flushPromises()
  return wrapper
}

const threeChapters = [
  chapter('p1', 'one', '第一章'),
  chapter('p2', 'two', '第二章'),
  chapter('p3', 'three', '第三章'),
]

describe('文章页专栏章节导航', () => {
  beforeEach(() => {
    getSeriesDetailMock.mockReset()
    wrapper?.unmount()
    wrapper = null
    document.body.innerHTML = ''
  })

  afterEach(() => {
    wrapper?.unmount()
    wrapper = null
    document.body.innerHTML = ''
  })

  it('有效上下文显示返回目录和上一章/下一章链接', async () => {
    getSeriesDetailMock.mockResolvedValue(detail('java-concurrency', threeChapters))
    const w = await mountNavigation({ seriesSlug: 'java-concurrency', postId: 'p2' })

    expect(w.find('[data-series-navigation]').exists()).toBe(true)
    expect(w.find('[data-series-directory]').attributes('href')).toBe('/series/java-concurrency')
    expect(w.find('[data-series-directory]').text()).toContain('返回目录')

    const prev = w.find('[data-series-prev]')
    const next = w.find('[data-series-next]')
    expect(prev.exists()).toBe(true)
    expect(prev.attributes('href')).toBe('/posts/one?series=java-concurrency')
    expect(prev.text()).toContain('上一章')
    expect(prev.text()).toContain('第一章')
    expect(next.exists()).toBe(true)
    expect(next.attributes('href')).toBe('/posts/three?series=java-concurrency')
    expect(next.text()).toContain('下一章')
    expect(next.text()).toContain('第三章')
    expect(w.text()).toContain('第 2 / 3 章')
  })

  it('首章隐藏上一章，末章隐藏下一章', async () => {
    getSeriesDetailMock.mockResolvedValue(detail('java-concurrency', threeChapters))
    const first = await mountNavigation({ seriesSlug: 'java-concurrency', postId: 'p1' })

    expect(first.find('[data-series-prev]').exists()).toBe(false)
    expect(first.find('[data-series-next]').attributes('href')).toBe(
      '/posts/two?series=java-concurrency',
    )

    first.unmount()
    wrapper = null
    document.body.innerHTML = ''
    getSeriesDetailMock.mockResolvedValue(detail('java-concurrency', threeChapters))
    const last = await mountNavigation({ seriesSlug: 'java-concurrency', postId: 'p3' })

    expect(last.find('[data-series-prev]').attributes('href')).toBe(
      '/posts/two?series=java-concurrency',
    )
    expect(last.find('[data-series-next]').exists()).toBe(false)
  })

  it('单章只显示返回目录，不显示上一章/下一章', async () => {
    getSeriesDetailMock.mockResolvedValue(
      detail('single', [chapter('p1', 'only', '唯一一章')]),
    )
    const w = await mountNavigation({ seriesSlug: 'single', postId: 'p1' })

    expect(w.find('[data-series-directory]').attributes('href')).toBe('/series/single')
    expect(w.find('[data-series-prev]').exists()).toBe(false)
    expect(w.find('[data-series-next]').exists()).toBe(false)
    expect(w.find('[data-series-chapters]').exists()).toBe(false)
    expect(w.findAll('a')).toHaveLength(1)
  })

  it('加载中、无专栏参数、失败、文章不在目录时均不渲染导航', async () => {
    const pending = deferred<SeriesDetail>()
    getSeriesDetailMock.mockReturnValue(pending.promise)
    const loading = await mountNavigation({ seriesSlug: 'java', postId: 'p1' })
    expect(loading.find('[data-series-navigation]').exists()).toBe(false)
    expect(loading.text()).toBe('')
    pending.resolve(detail('java', threeChapters))
    await flushPromises()
    expect(loading.find('[data-series-navigation]').exists()).toBe(true)

    loading.unmount()
    wrapper = null
    document.body.innerHTML = ''
    getSeriesDetailMock.mockReset()
    getSeriesDetailMock.mockResolvedValue(detail('java', threeChapters))
    const noSeries = await mountNavigation({ seriesSlug: null, postId: 'p1' })
    expect(getSeriesDetailMock).not.toHaveBeenCalled()
    expect(noSeries.find('[data-series-navigation]').exists()).toBe(false)

    noSeries.unmount()
    wrapper = null
    document.body.innerHTML = ''
    getSeriesDetailMock.mockReset()
    getSeriesDetailMock.mockRejectedValue(new ApiError(3000, '专栏不存在', 404))
    const hidden = await mountNavigation({ seriesSlug: 'hidden', postId: 'p1' })
    expect(hidden.find('[data-series-navigation]').exists()).toBe(false)

    hidden.unmount()
    wrapper = null
    document.body.innerHTML = ''
    getSeriesDetailMock.mockReset()
    getSeriesDetailMock.mockResolvedValue(detail('java', threeChapters))
    const outside = await mountNavigation({ seriesSlug: 'java', postId: 'p9' })
    expect(outside.find('[data-series-navigation]').exists()).toBe(false)
  })

  it('切换 props 后清空旧导航，旧响应不会覆盖新上下文', async () => {
    const first = deferred<SeriesDetail>()
    const second = deferred<SeriesDetail>()
    getSeriesDetailMock
      .mockImplementationOnce(() => first.promise)
      .mockImplementationOnce(() => second.promise)
    const w = await mountNavigation({ seriesSlug: 'a', postId: 'p1' })

    await w.setProps({ seriesSlug: 'b', postId: 'p1' })
    await flushPromises()
    expect(getSeriesDetailMock).toHaveBeenLastCalledWith('b')
    expect(w.find('[data-series-navigation]').exists()).toBe(false)

    second.resolve(detail('b', [chapter('p1', 'b-one', 'B 第一章'), chapter('p2', 'b-two', 'B 第二章')]))
    await flushPromises()
    expect(w.find('[data-series-navigation]').exists()).toBe(true)
    expect(w.find('[data-series-directory]').attributes('href')).toBe('/series/b')
    expect(w.find('[data-series-next]').attributes('href')).toBe('/posts/b-two?series=b')

    first.resolve(detail('a', threeChapters))
    await flushPromises()
    expect(w.find('[data-series-directory]').attributes('href')).toBe('/series/b')
    expect(w.find('[data-series-next]').text()).toContain('B 第二章')

    getSeriesDetailMock.mockResolvedValue(
      detail('b', [chapter('p1', 'b-one', 'B 第一章'), chapter('p2', 'b-two', 'B 第二章')]),
    )
    await w.setProps({ postId: 'p2' })
    await flushPromises()

    expect(w.find('[data-series-prev]').attributes('href')).toBe('/posts/b-one?series=b')
    expect(w.find('[data-series-next]').exists()).toBe(false)
  })

  it('上下文有效或失效时发出 valid-change 事件，供父组件切换原有前后篇导航', async () => {
    const pending = deferred<SeriesDetail>()
    getSeriesDetailMock.mockReturnValueOnce(pending.promise)
    const w = await mountNavigation({ seriesSlug: 'java', postId: 'p1' })

    expect(w.emitted('valid-change')).toBeUndefined()
    pending.resolve(detail('java', threeChapters))
    await flushPromises()
    expect(w.emitted('valid-change')?.at(-1)).toEqual([true])

    getSeriesDetailMock.mockRejectedValueOnce(new ApiError(3000, '专栏不存在', 404))
    await w.setProps({ seriesSlug: 'hidden' })
    await flushPromises()
    expect(w.emitted('valid-change')?.at(-1)).toEqual([false])
  })

  it('移动端使用单列堆叠、可换行长标题和语义化导航链接', async () => {
    const longTitle = '一个非常非常长的章节标题，用来确认窄屏下不会撑破文章布局并且可以正常换行显示完整内容'
    getSeriesDetailMock.mockResolvedValue(
      detail('java', [chapter('p1', 'one', longTitle), chapter('p2', 'two', '第二章')]),
    )
    const w = await mountNavigation({ seriesSlug: 'java', postId: 'p2' })

    const nav = w.find('nav[aria-label="专栏章节导航"]')
    expect(nav.exists()).toBe(true)
    const chapters = w.find('[data-series-chapters]')
    expect(chapters.classes()).toContain('grid-cols-1')
    expect(chapters.classes()).toContain('sm:grid-cols-2')

    const prev = w.find('[data-series-prev]')
    expect(prev.element.tagName).toBe('A')
    expect(prev.attributes('href')).toBe('/posts/one?series=java')
    expect(prev.text()).toContain(longTitle)
    expect(prev.classes()).toContain('min-w-0')
    const title = prev.findAll('div').at(-1)!
    expect(title.classes()).toContain('break-words')
    expect(title.classes()).toContain('line-clamp-2')

    expect(w.find('[data-series-directory]').element.tagName).toBe('A')
    expect(w.find('[data-series-next]').exists()).toBe(false)
  })
})
