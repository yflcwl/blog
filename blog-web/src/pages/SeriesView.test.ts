import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import ElementPlus from 'element-plus'
import SeriesView from './SeriesView.vue'
import { getSeriesList, type SeriesSummary } from '../api/series'
import { ApiError } from '../api/http'

vi.mock('../api/series', () => ({
  getSeriesList: vi.fn(),
  getSeriesDetail: vi.fn(),
}))

const getSeriesListMock = vi.mocked(getSeriesList)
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

async function mountPage() {
  const router = createTestRouter()
  await router.push('/series')
  await router.isReady()
  wrapper = mount(SeriesView, {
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

const SERIES: SeriesSummary[] = [
  {
    id: 's1',
    name: 'Java 并发',
    slug: 'java-concurrency',
    intro: '按顺序理解并发基础',
    chapterCount: 3,
  },
  {
    id: 's2',
    name: 'Vue 原理',
    slug: 'vue-internals',
    intro: '从响应式到渲染器',
    chapterCount: 2,
  },
]

function retryButton(w: VueWrapper) {
  const button = w.findAll('button').find((item) => item.text().includes('重试'))
  expect(button, '找不到重试按钮').toBeTruthy()
  return button!
}

describe('专栏列表页', () => {
  beforeEach(() => {
    getSeriesListMock.mockReset()
    wrapper?.unmount()
    wrapper = null
    document.body.innerHTML = ''
  })

  afterEach(() => {
    wrapper?.unmount()
    wrapper = null
    document.body.innerHTML = ''
  })

  it('展示专栏名称、简介、可读章节数，并链接到专栏详情', async () => {
    getSeriesListMock.mockResolvedValue(SERIES)
    const { wrapper, router } = await mountPage()

    const links = wrapper.findAll('[data-series-slug]')
    expect(links.map((link) => link.attributes('data-series-slug'))).toEqual([
      'java-concurrency',
      'vue-internals',
    ])
    expect(links[0].attributes('href')).toBe('/series/java-concurrency')
    expect(links[0].text()).toContain('Java 并发')
    expect(links[0].text()).toContain('按顺序理解并发基础')
    expect(links[0].text()).toContain('共 3 章')
    expect(links[1].attributes('href')).toBe('/series/vue-internals')
    expect(links[1].text()).toContain('共 2 章')

    await links[0].trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.fullPath).toBe('/series/java-concurrency')
  })

  it('加载中显示骨架屏且不闪现空态或失败态', async () => {
    const pending = deferred<SeriesSummary[]>()
    getSeriesListMock.mockReturnValue(pending.promise)
    const { wrapper } = await mountPage()

    expect(getSeriesListMock).toHaveBeenCalledTimes(1)
    expect(wrapper.find('[aria-label="正在加载专栏"]').exists()).toBe(true)
    expect(wrapper.text()).not.toContain('还没有专栏')
    expect(wrapper.text()).not.toContain('内容加载失败')

    pending.resolve(SERIES)
    await flushPromises()

    expect(wrapper.find('[aria-label="正在加载专栏"]').exists()).toBe(false)
    expect(wrapper.text()).toContain('Java 并发')
  })

  it('空列表显示空态', async () => {
    getSeriesListMock.mockResolvedValue([])
    const { wrapper } = await mountPage()

    expect(wrapper.text()).toContain('还没有专栏')
    expect(wrapper.findAll('[data-series-slug]')).toHaveLength(0)
    expect(wrapper.text()).not.toContain('内容加载失败')
  })

  it('加载失败显示重试，重试成功后显示专栏列表', async () => {
    getSeriesListMock
      .mockRejectedValueOnce(new ApiError(-1, '网络连接失败', 0))
      .mockResolvedValueOnce(SERIES)
    const { wrapper } = await mountPage()

    expect(wrapper.text()).toContain('内容加载失败')
    expect(wrapper.findAll('[data-series-slug]')).toHaveLength(0)

    await retryButton(wrapper).trigger('click')
    await flushPromises()

    expect(getSeriesListMock).toHaveBeenCalledTimes(2)
    expect(wrapper.text()).not.toContain('内容加载失败')
    expect(wrapper.findAll('[data-series-slug]')).toHaveLength(2)
    expect(wrapper.text()).toContain('Vue 原理')
  })
})
