import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import ElementPlus from 'element-plus'
import TagsView from './TagsView.vue'
import { getPosts, type PostSummary } from '../api/posts'
import { getTags, type TagItem } from '../api/taxonomy'
import type { PageResult } from '../api/types'
import { ApiError } from '../api/http'

vi.mock('../api/posts', () => ({ getPosts: vi.fn() }))
vi.mock('../api/taxonomy', () => ({ getTags: vi.fn() }))

const getPostsMock = vi.mocked(getPosts)
const getTagsMock = vi.mocked(getTags)

const TAGS: TagItem[] = [
  { id: 't1', name: 'Java', count: 2 },
  { id: 't2', name: 'Vue', count: 1 },
]

const Stub = { render: () => null }

let wrapper: VueWrapper | null = null

function createTestRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'home', component: Stub },
      { path: '/tags', name: 'tags', component: Stub },
      { path: '/posts/:slug', name: 'post', component: Stub },
    ],
  })
}

async function mountAt(path: string) {
  const router = createTestRouter()
  await router.push(path)
  await router.isReady()
  wrapper = mount(TagsView, {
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

function post(slug: string, title: string): PostSummary {
  return {
    id: slug,
    slug,
    title,
    excerpt: '',
    readMinutes: 1,
    likes: 0,
    featured: false,
    publishedAt: null,
    tags: [],
  }
}

function pageResult(list: PostSummary[], page = 1, total = list.length, size = 10): PageResult<PostSummary> {
  return { list, page, size, total }
}

function shownPosts(w: VueWrapper) {
  return w.findAll('[data-post-title]').map((item) => item.attributes('data-post-title'))
}

function tagButton(w: VueWrapper, name: string) {
  const button = w.findAll('button').find((item) => item.text().includes(name))
  expect(button, `找不到标签按钮 ${name}`).toBeTruthy()
  return button!
}

function retryButton(w: VueWrapper) {
  const button = w.findAll('button').find((item) => item.text().includes('重试'))
  expect(button, '找不到重试按钮').toBeTruthy()
  return button!
}

describe('标签文章页', () => {
  beforeEach(() => {
    getPostsMock.mockReset()
    getTagsMock.mockReset()
    getTagsMock.mockResolvedValue(TAGS)
    wrapper?.unmount()
    wrapper = null
    document.body.innerHTML = ''
  })

  afterEach(() => {
    wrapper?.unmount()
    wrapper = null
    document.body.innerHTML = ''
  })

  it('标签 A 请求较慢时切到 B，B 先返回后只显示 B 的文章', async () => {
    const resultA = deferred<PageResult<PostSummary>>()
    const resultB = deferred<PageResult<PostSummary>>()
    getPostsMock.mockImplementation((filters) =>
      filters.tag === 'Java' ? resultA.promise : resultB.promise,
    )
    const { wrapper, router } = await mountAt('/tags?tag=Java')
    expect(getPostsMock).toHaveBeenCalledWith({ page: 1, tag: 'Java' })

    await tagButton(wrapper, 'Vue').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query.tag).toBe('Vue')
    expect(getPostsMock).toHaveBeenCalledWith({ page: 1, tag: 'Vue' })

    resultB.resolve(pageResult([post('vue-post', 'Vue 标签文章')]))
    await flushPromises()
    expect(shownPosts(wrapper)).toEqual(['vue-post'])

    resultA.resolve(pageResult([post('java-post', 'Java 标签文章')]))
    await flushPromises()
    expect(shownPosts(wrapper)).toEqual(['vue-post'])
    expect(wrapper.text()).not.toContain('Java 标签文章')
  })

  it('切换标签后旧标签文章立即清理，加载中不显示旧数据', async () => {
    const resultB = deferred<PageResult<PostSummary>>()
    getPostsMock.mockImplementation((filters) =>
      filters.tag === 'Java'
        ? Promise.resolve(pageResult([post('java-post', 'Java 标签文章')], 1, 15))
        : resultB.promise,
    )
    const { wrapper } = await mountAt('/tags?tag=Java')
    expect(shownPosts(wrapper)).toEqual(['java-post'])

    await tagButton(wrapper, 'Vue').trigger('click')
    await flushPromises()

    expect(shownPosts(wrapper)).toEqual([])
    expect(wrapper.text()).not.toContain('Java 标签文章')
    expect(wrapper.find('[aria-label="正在加载文章"]').exists()).toBe(true)

    resultB.resolve(pageResult([post('vue-post', 'Vue 标签文章')], 1, 15))
    await flushPromises()
    expect(shownPosts(wrapper)).toEqual(['vue-post'])
  })

  it('切到 B 失败时显示 B 的重试入口且不显示 A 数据，重试只请求当前条件并显示 B', async () => {
    getPostsMock
      .mockResolvedValueOnce(pageResult([post('java-post', 'Java 标签文章')]))
      .mockRejectedValueOnce(new ApiError(500, '服务器错误', 500))
      .mockResolvedValueOnce(pageResult([post('vue-post', 'Vue 标签文章')]))
    const { wrapper } = await mountAt('/tags?tag=Java')
    expect(shownPosts(wrapper)).toEqual(['java-post'])

    await tagButton(wrapper, 'Vue').trigger('click')
    await flushPromises()

    expect(getPostsMock).toHaveBeenLastCalledWith({ page: 1, tag: 'Vue' })
    expect(wrapper.text()).toContain('内容加载失败')
    expect(shownPosts(wrapper)).toEqual([])
    expect(wrapper.text()).not.toContain('Java 标签文章')

    const retry = retryButton(wrapper)
    expect(getPostsMock).toHaveBeenCalledTimes(2)
    await retry.trigger('click')
    await flushPromises()

    expect(getPostsMock).toHaveBeenCalledTimes(3)
    expect(getPostsMock).toHaveBeenLastCalledWith({ page: 1, tag: 'Vue' })
    expect(shownPosts(wrapper)).toEqual(['vue-post'])
    expect(wrapper.text()).not.toContain('Java 标签文章')
    expect(wrapper.text()).not.toContain('内容加载失败')
  })

  it('翻到第 2 页失败后重试请求第 2 页并成功显示', async () => {
    getPostsMock
      .mockResolvedValueOnce(pageResult([post('java-p1', '第 1 页文章')], 1, 15))
      .mockRejectedValueOnce(new ApiError(500, '服务器错误', 500))
      .mockResolvedValueOnce(pageResult([post('java-p2', '第 2 页文章')], 2, 15))
    const { wrapper, router } = await mountAt('/tags?tag=Java')
    expect(shownPosts(wrapper)).toEqual(['java-p1'])

    await wrapper.find('button[aria-label="下一页"]').trigger('click')
    await flushPromises()

    expect(router.currentRoute.value.query).toMatchObject({ tag: 'Java', page: '2' })
    expect(getPostsMock).toHaveBeenLastCalledWith({ page: 2, tag: 'Java' })
    expect(wrapper.text()).toContain('内容加载失败')
    expect(shownPosts(wrapper)).toEqual([])

    await retryButton(wrapper).trigger('click')
    await flushPromises()

    expect(getPostsMock).toHaveBeenLastCalledWith({ page: 2, tag: 'Java' })
    expect(shownPosts(wrapper)).toEqual(['java-p2'])
    expect(wrapper.text()).not.toContain('内容加载失败')
  })

  it('标签切换回到第 1 页，翻页保留标签', async () => {
    getPostsMock.mockImplementation((filters) => {
      const page = filters.page
      const label = filters.tag ?? '全部'
      return Promise.resolve(
        pageResult([post(`${filters.tag ?? 'all'}-p${page}`, `${label} 第 ${page} 页`)], page, 25),
      )
    })
    const { wrapper, router } = await mountAt('/tags?tag=Java&page=2')
    expect(getPostsMock).toHaveBeenLastCalledWith({ page: 2, tag: 'Java' })

    await tagButton(wrapper, 'Vue').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ tag: 'Vue' })
    expect(getPostsMock).toHaveBeenLastCalledWith({ page: 1, tag: 'Vue' })

    await wrapper.find('button[aria-label="下一页"]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ tag: 'Vue', page: '2' })
    expect(getPostsMock).toHaveBeenLastCalledWith({ page: 2, tag: 'Vue' })
  })

  it('当前标签没有文章时显示空态', async () => {
    getPostsMock.mockResolvedValue(pageResult([], 1, 0))
    const { wrapper } = await mountAt('/tags?tag=Java')

    expect(wrapper.text()).toContain('这个标签下还没有文章')
    expect(shownPosts(wrapper)).toEqual([])
  })
})
