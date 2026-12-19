import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import ElementPlus from 'element-plus'
import SeriesDetailView from './SeriesDetailView.vue'
import { getSeriesDetail, type SeriesDetail } from '../api/series'
import { ApiError } from '../api/http'

vi.mock('../api/series', () => ({
  getSeriesList: vi.fn(),
  getSeriesDetail: vi.fn(),
}))

const getSeriesDetailMock = vi.mocked(getSeriesDetail)
const Stub = { render: () => null }

let wrapper: VueWrapper | null = null

function createTestRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'home', component: Stub },
      { path: '/series', name: 'series', component: Stub },
      { path: '/series/:slug', name: 'series-detail', component: Stub },
      { path: '/posts/:slug', name: 'post', component: Stub },
    ],
  })
}

async function mountAt(path: string) {
  const router = createTestRouter()
  await router.push(path)
  await router.isReady()
  wrapper = mount(SeriesDetailView, {
    attachTo: document.body,
    global: { plugins: [createPinia(), ElementPlus, router] },
  })
  await flushPromises()
  return { wrapper, router }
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

const DETAIL: SeriesDetail = {
  name: 'Java 并发',
  slug: 'java-concurrency',
  intro: '按顺序理解并发基础',
  chapterCount: 2,
  chapters: [
    { id: '103', slug: 'jmm', title: '内存模型' },
    { id: '102', slug: 'locks', title: '锁' },
  ],
}

function retryButton(w: VueWrapper) {
  const button = w.findAll('button').find((item) => item.text().includes('重试'))
  expect(button, '找不到重试按钮').toBeTruthy()
  return button!
}

describe('专栏详情页', () => {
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

  it('展示名称、简介、可读章节数和按顺序编号的目录链接', async () => {
    const rawChapters = [
      { id: '103', slug: 'jmm', title: '内存模型', position: 9 },
      { id: '102', slug: 'locks', title: '锁', position: 42 },
    ]
    getSeriesDetailMock.mockResolvedValue({
      ...DETAIL,
      chapters: rawChapters as SeriesDetail['chapters'],
    })
    const { wrapper } = await mountAt('/series/java-concurrency')

    expect(getSeriesDetailMock).toHaveBeenCalledWith('java-concurrency')
    expect(wrapper.text()).toContain('Java 并发')
    expect(wrapper.text()).toContain('按顺序理解并发基础')
    expect(wrapper.text()).toContain('共 2 章')

    const numbers = wrapper.findAll('[data-chapter-number]').map((item) => item.text())
    expect(numbers).toEqual(['1', '2'])

    const links = wrapper.findAll('[data-chapter-slug]')
    expect(links.map((link) => link.attributes('data-chapter-slug'))).toEqual(['jmm', 'locks'])
    expect(links[0].text()).toContain('内存模型')
    expect(links[1].text()).toContain('锁')
    expect(links[0].attributes('href')).toBe('/posts/jmm?series=java-concurrency')
    expect(links[1].attributes('href')).toBe('/posts/locks?series=java-concurrency')
    expect(wrapper.text()).not.toContain('内容加载失败')
    expect(wrapper.text()).not.toContain('专栏不存在')
  })

  it('加载中显示加载状态且不显示旧专栏内容', async () => {
    const pending = deferred<SeriesDetail>()
    getSeriesDetailMock.mockReturnValue(pending.promise)
    const { wrapper } = await mountAt('/series/java-concurrency')

    expect(wrapper.find('[aria-label="正在加载专栏"]').exists()).toBe(true)
    expect(wrapper.text()).not.toContain('Java 并发')
    expect(wrapper.text()).not.toContain('专栏不存在')
    expect(wrapper.text()).not.toContain('内容加载失败')

    pending.resolve(DETAIL)
    await flushPromises()

    expect(wrapper.find('[aria-label="正在加载专栏"]').exists()).toBe(false)
    expect(wrapper.text()).toContain('Java 并发')
    expect(wrapper.findAll('[data-chapter-slug]')).toHaveLength(2)
  })

  it('专栏隐藏、不存在或没有可读章节时显示专栏不存在空态', async () => {
    getSeriesDetailMock.mockRejectedValueOnce(new ApiError(3000, '专栏不存在', 404))
    const first = await mountAt('/series/hidden')
    expect(first.wrapper.text()).toContain('专栏不存在')
    expect(first.wrapper.text()).not.toContain('内容加载失败')
    expect(first.wrapper.findAll('button').some((item) => item.text().includes('重试'))).toBe(false)

    wrapper?.unmount()
    wrapper = null
    document.body.innerHTML = ''
    getSeriesDetailMock.mockReset()
    getSeriesDetailMock.mockResolvedValueOnce({
      ...DETAIL,
      slug: 'empty',
      chapterCount: 0,
      chapters: [],
    })
    const second = await mountAt('/series/empty')
    expect(second.wrapper.text()).toContain('专栏不存在')
    expect(second.wrapper.findAll('[data-chapter-slug]')).toHaveLength(0)
  })

  it('网络失败显示重试，重试成功后显示专栏目录', async () => {
    getSeriesDetailMock
      .mockRejectedValueOnce(new ApiError(-1, '网络连接失败', 0))
      .mockResolvedValueOnce(DETAIL)
    const { wrapper } = await mountAt('/series/java-concurrency')

    expect(wrapper.text()).toContain('内容加载失败')
    expect(wrapper.text()).not.toContain('专栏不存在')
    expect(wrapper.findAll('[data-chapter-slug]')).toHaveLength(0)

    await retryButton(wrapper).trigger('click')
    await flushPromises()

    expect(getSeriesDetailMock).toHaveBeenCalledTimes(2)
    expect(getSeriesDetailMock).toHaveBeenLastCalledWith('java-concurrency')
    expect(wrapper.text()).not.toContain('内容加载失败')
    expect(wrapper.findAll('[data-chapter-slug]')).toHaveLength(2)
    expect(wrapper.text()).toContain('内存模型')
  })

  it('切换专栏地址时清空旧目录，迟到的旧响应不会覆盖新专栏', async () => {
    const first = deferred<SeriesDetail>()
    const second = deferred<SeriesDetail>()
    getSeriesDetailMock.mockImplementation((slug) => (slug === 'first' ? first.promise : second.promise))
    const router = createTestRouter()
    await router.push('/series/first')
    await router.isReady()
    wrapper = mount(SeriesDetailView, {
      attachTo: document.body,
      global: { plugins: [createPinia(), ElementPlus, router] },
    })

    await router.push('/series/second')
    await flushPromises()
    expect(getSeriesDetailMock).toHaveBeenLastCalledWith('second')
    expect(wrapper.find('[aria-label="正在加载专栏"]').exists()).toBe(true)

    second.resolve({
      name: '第二专栏',
      slug: 'second',
      intro: '第二简介',
      chapterCount: 1,
      chapters: [{ id: '201', slug: 'second-post', title: '第二篇' }],
    })
    await flushPromises()
    expect(wrapper.text()).toContain('第二专栏')
    expect(wrapper.find('[data-chapter-slug="second-post"]').attributes('href')).toBe(
      '/posts/second-post?series=second',
    )

    first.resolve(DETAIL)
    await flushPromises()
    expect(wrapper.text()).toContain('第二专栏')
    expect(wrapper.text()).not.toContain('Java 并发')
    expect(wrapper.text()).not.toContain('内存模型')
  })
})
