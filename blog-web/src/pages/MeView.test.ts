import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import ElementPlus from 'element-plus'
import type { Component } from 'vue'
import MeView from './MeView.vue'
import { listFavorites, removeFavorite } from '../api/favorites'
import { ApiError } from '../api/http'
import type { PostSummary } from '../api/posts'
import type { PageResult } from '../api/types'
import { useReaderStore } from '../stores/reader'

vi.mock('../api/favorites', () => ({
  getFavoriteStatus: vi.fn(),
  addFavorite: vi.fn(),
  removeFavorite: vi.fn(),
  listFavorites: vi.fn(),
  FAVORITE_PAGE_SIZE: 10,
}))

const listFavoritesMock = vi.mocked(listFavorites)
const removeFavoriteMock = vi.mocked(removeFavorite)
const Stub = { render: () => null }
const READER = { token: 't1', account: 'u1', nickname: '甲' }

let wrapper: VueWrapper | null = null

function deferred<T>() {
  let resolve: (value: T) => void = () => {}
  let reject: (reason?: unknown) => void = () => {}
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

function createTestRouter(meComponent: Component = Stub) {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'home', component: Stub },
      { path: '/me', name: 'me', component: meComponent },
      { path: '/login', name: 'login', component: Stub },
      { path: '/posts/:slug', name: 'post', component: Stub },
    ],
  })
}

function makePost(
  id: string,
  slug = id,
  title = `${id} 标题`,
  excerpt = `${id} 摘要`,
): PostSummary {
  return {
    id,
    slug,
    title,
    excerpt,
    readMinutes: 2,
    likes: 0,
    featured: false,
    publishedAt: null,
    tags: [],
  }
}

function pageResult(
  list: PostSummary[],
  page = 1,
  total = list.length,
  size = 10,
): PageResult<PostSummary> {
  return { list, page, size, total }
}

async function mountMe(
  path = '/me',
  options: { reader?: { token: string; account: string; nickname: string } } = {},
) {
  const pinia = createPinia()
  setActivePinia(pinia)
  if (options.reader) {
    const reader = useReaderStore()
    reader.token = options.reader.token
    reader.account = options.reader.account
    reader.nickname = options.reader.nickname
  }
  const router = createTestRouter()
  await router.push(path)
  await router.isReady()
  wrapper = mount(MeView, {
    attachTo: document.body,
    global: { plugins: [pinia, ElementPlus, router] },
  })
  await flushPromises()
  return { wrapper, router, reader: useReaderStore() }
}

describe('个人中心页', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    document.body.innerHTML = ''
    listFavoritesMock.mockReset()
    listFavoritesMock.mockResolvedValue(pageResult([], 1, 0))
    removeFavoriteMock.mockReset()
    wrapper?.unmount()
    wrapper = null
  })

  afterEach(() => {
    wrapper?.unmount()
    wrapper = null
    document.body.innerHTML = ''
  })

  it('首次进入按 reader store 恢复登录态，展示当前读者信息和收藏列表', async () => {
    localStorage.setItem('blog.readerToken', 'restored-token')
    localStorage.setItem('blog.readerNickname', '恢复读者')
    localStorage.setItem('blog.readerAccount', 'restored-account')
    listFavoritesMock.mockResolvedValueOnce(
      pageResult([makePost('p1', 'first-post', '第一篇文章', '第一篇摘要')]),
    )

    const { wrapper } = await mountMe('/me')

    expect(listFavoritesMock).toHaveBeenCalledWith({ page: 1, size: 10 }, 'restored-token')
    expect(wrapper.find('[data-reader-nickname]').text()).toBe('恢复读者')
    expect(wrapper.find('[data-reader-account]').text()).toContain('restored-account')
    const item = wrapper.find('[data-favorite-item="p1"]')
    expect(item.exists()).toBe(true)
    expect(item.text()).toContain('第一篇文章')
    expect(item.text()).toContain('第一篇摘要')
    expect(wrapper.find('[data-favorite-link="first-post"]').attributes('href')).toBe(
      '/posts/first-post',
    )
  })

  it('加载中显示加载状态且不闪空态', async () => {
    const pending = deferred<PageResult<PostSummary>>()
    listFavoritesMock.mockReturnValueOnce(pending.promise)
    const { wrapper } = await mountMe('/me', { reader: READER })

    expect(wrapper.find('[aria-label="正在加载收藏"]').exists()).toBe(true)
    expect(wrapper.find('[data-favorites-empty]').exists()).toBe(false)

    pending.resolve(pageResult([makePost('p1')]))
    await flushPromises()

    expect(wrapper.find('[aria-label="正在加载收藏"]').exists()).toBe(false)
    expect(wrapper.text()).toContain('p1 标题')
  })

  it('没有收藏时显示空态引导去文章列表', async () => {
    listFavoritesMock.mockResolvedValueOnce(pageResult([], 1, 0))
    const { wrapper } = await mountMe('/me', { reader: READER })

    expect(wrapper.find('[data-favorites-empty]').exists()).toBe(true)
    expect(wrapper.text()).toContain('还没有收藏的文章')
    expect(wrapper.text()).not.toContain('内容加载失败')
    const guide = wrapper.find('[data-favorites-guide]')
    expect(guide.exists()).toBe(true)
    expect(guide.attributes('href')).toBe('/')
  })

  it('加载失败显示重试入口，重试成功后显示收藏', async () => {
    listFavoritesMock
      .mockRejectedValueOnce(new ApiError(500, '服务器错误', 500))
      .mockResolvedValueOnce(pageResult([makePost('p1', 'p1', '重试后的文章')]))
    const { wrapper } = await mountMe('/me', { reader: READER })

    expect(wrapper.text()).toContain('内容加载失败')
    expect(wrapper.find('[data-favorites-empty]').exists()).toBe(false)
    const retry = wrapper.findAll('button').find((button) => button.text().includes('重试'))
    expect(retry).toBeTruthy()
    await retry!.trigger('click')
    await flushPromises()

    expect(listFavoritesMock).toHaveBeenCalledTimes(2)
    expect(wrapper.text()).toContain('重试后的文章')
    expect(wrapper.text()).not.toContain('内容加载失败')
  })

  it('按地址栏页码加载，刷新后保持分页状态', async () => {
    listFavoritesMock.mockImplementation((query) =>
      Promise.resolve(
        query.page === 2
          ? pageResult([makePost('p2', 'second-page', '第二页文章')], 2, 15)
          : pageResult([makePost('p1', 'first-page', '第一页文章')], 1, 15),
      ),
    )
    const first = await mountMe('/me?page=2&tab=fav', { reader: READER })
    expect(listFavoritesMock).toHaveBeenLastCalledWith({ page: 2, size: 10 }, 't1')
    expect(first.wrapper.text()).toContain('第二页文章')
    expect(first.wrapper.find('[aria-current="page"]').text()).toBe('2')
    const fullPath = first.router.currentRoute.value.fullPath
    first.wrapper.unmount()
    wrapper = null
    document.body.innerHTML = ''

    const second = await mountMe(fullPath, { reader: READER })
    expect(listFavoritesMock).toHaveBeenLastCalledWith({ page: 2, size: 10 }, 't1')
    expect(second.wrapper.text()).toContain('第二页文章')
    expect(second.wrapper.find('[aria-current="page"]').text()).toBe('2')

    await second.wrapper.find('button[aria-label="上一页"]').trigger('click')
    await flushPromises()
    expect(second.router.currentRoute.value.fullPath).toBe('/me?tab=fav')
    expect(listFavoritesMock).toHaveBeenLastCalledWith({ page: 1, size: 10 }, 't1')
    expect(second.wrapper.text()).toContain('第一页文章')
  })

  it('列表内取消收藏成功时禁用当前项并刷新列表', async () => {
    listFavoritesMock
      .mockResolvedValueOnce(pageResult([makePost('p1'), makePost('p2')], 1, 2))
      .mockResolvedValueOnce(pageResult([makePost('p2')], 1, 1))
    const pendingRemove = deferred<{ favorited: boolean }>()
    removeFavoriteMock.mockReturnValueOnce(pendingRemove.promise)
    const { wrapper } = await mountMe('/me', { reader: READER })

    const p1Button = wrapper.find('[data-unfavorite-button="p1"]')
    const p2Button = wrapper.find('[data-unfavorite-button="p2"]')
    await p1Button.trigger('click')
    await flushPromises()

    expect(removeFavoriteMock).toHaveBeenCalledWith('p1', 't1')
    expect(p1Button.attributes('disabled')).toBeDefined()
    expect(p1Button.classes()).toContain('is-loading')
    expect(p2Button.attributes('disabled')).toBeUndefined()

    pendingRemove.resolve({ favorited: false })
    await flushPromises()

    expect(listFavoritesMock).toHaveBeenCalledTimes(2)
    expect(wrapper.find('[data-favorite-item="p1"]').exists()).toBe(false)
    expect(wrapper.find('[data-favorite-item="p2"]').exists()).toBe(true)
  })

  it('取消失败保留条目并显示提示，当前项恢复可操作', async () => {
    listFavoritesMock.mockResolvedValueOnce(
      pageResult([makePost('p1'), makePost('p2')], 1, 2),
    )
    removeFavoriteMock.mockRejectedValueOnce(new ApiError(-1, '网络连接失败', 0))
    const { wrapper, reader } = await mountMe('/me', { reader: READER })

    await wrapper.find('[data-unfavorite-button="p1"]').trigger('click')
    await flushPromises()

    expect(removeFavoriteMock).toHaveBeenCalledTimes(1)
    expect(wrapper.find('[data-favorite-item="p1"]').exists()).toBe(true)
    expect(wrapper.find('[data-favorite-item="p2"]').exists()).toBe(true)
    expect(wrapper.find('[data-cancel-error]').text()).toContain('取消收藏失败')
    expect(
      wrapper.find('[data-unfavorite-button="p1"]').attributes('disabled'),
    ).toBeUndefined()
    expect(listFavoritesMock).toHaveBeenCalledTimes(1)
    expect(reader.isLoggedIn).toBe(true)
  })

  it('最后一页唯一一项取消成功后回到上一页并保留其他查询参数', async () => {
    listFavoritesMock.mockImplementation((query) =>
      Promise.resolve(
        query.page === 2
          ? pageResult([makePost('p-last')], 2, 11)
          : pageResult([makePost('p-first')], 1, 11),
      ),
    )
    removeFavoriteMock.mockResolvedValueOnce({ favorited: false })
    const { wrapper, router } = await mountMe('/me?page=2&tab=fav', { reader: READER })
    expect(listFavoritesMock).toHaveBeenCalledWith({ page: 2, size: 10 }, 't1')

    await wrapper.find('[data-unfavorite-button="p-last"]').trigger('click')
    await flushPromises()

    expect(removeFavoriteMock).toHaveBeenCalledWith('p-last', 't1')
    expect(router.currentRoute.value.path).toBe('/me')
    expect(router.currentRoute.value.query).toMatchObject({ tab: 'fav' })
    expect(router.currentRoute.value.query.page).toBeUndefined()
    expect(listFavoritesMock).toHaveBeenLastCalledWith({ page: 1, size: 10 }, 't1')
    expect(wrapper.text()).toContain('p-first 标题')
    expect(wrapper.text()).not.toContain('p-last 标题')
  })

  it('第一页唯一一项取消后清空并显示空态引导', async () => {
    listFavoritesMock
      .mockResolvedValueOnce(pageResult([makePost('p1')], 1, 1))
      .mockResolvedValueOnce(pageResult([], 1, 0))
    removeFavoriteMock.mockResolvedValueOnce({ favorited: false })
    const { wrapper, router } = await mountMe('/me', { reader: READER })

    await wrapper.find('[data-unfavorite-button="p1"]').trigger('click')
    await flushPromises()

    expect(removeFavoriteMock).toHaveBeenCalledWith('p1', 't1')
    expect(listFavoritesMock).toHaveBeenCalledTimes(2)
    expect(router.currentRoute.value.fullPath).toBe('/me')
    expect(wrapper.find('[data-favorites-empty]').exists()).toBe(true)
    expect(wrapper.text()).toContain('还没有收藏的文章')
  })

  it('切换账号立即清空旧列表并加载新账号收藏', async () => {
    const newRead = deferred<PageResult<PostSummary>>()
    listFavoritesMock
      .mockResolvedValueOnce(pageResult([makePost('a1', 'a1', '账号一收藏')]))
      .mockReturnValueOnce(newRead.promise)
    const { wrapper, reader } = await mountMe('/me', { reader: READER })
    expect(wrapper.text()).toContain('账号一收藏')

    reader.token = 't2'
    reader.account = 'u2'
    reader.nickname = '乙'
    await flushPromises()

    expect(listFavoritesMock).toHaveBeenLastCalledWith({ page: 1, size: 10 }, 't2')
    expect(wrapper.text()).not.toContain('账号一收藏')
    expect(wrapper.find('[aria-label="正在加载收藏"]').exists()).toBe(true)
    expect(wrapper.find('[data-reader-nickname]').text()).toBe('乙')

    newRead.resolve(pageResult([makePost('b1', 'b1', '账号二收藏')]))
    await flushPromises()
    expect(wrapper.text()).toContain('账号二收藏')
    expect(wrapper.text()).not.toContain('账号一收藏')
  })

  it('切换账号后旧账号迟到响应不污染新账号列表', async () => {
    const oldRead = deferred<PageResult<PostSummary>>()
    const newRead = deferred<PageResult<PostSummary>>()
    listFavoritesMock.mockImplementation((_query, token) =>
      token === 't1' ? oldRead.promise : newRead.promise,
    )
    const { wrapper, reader } = await mountMe('/me', { reader: READER })
    expect(listFavoritesMock).toHaveBeenCalledWith({ page: 1, size: 10 }, 't1')

    reader.token = 't2'
    reader.account = 'u2'
    reader.nickname = '乙'
    await flushPromises()
    expect(listFavoritesMock).toHaveBeenLastCalledWith({ page: 1, size: 10 }, 't2')

    newRead.resolve(pageResult([makePost('b1', 'b1', '账号二收藏')]))
    await flushPromises()
    expect(wrapper.text()).toContain('账号二收藏')

    oldRead.resolve(pageResult([makePost('a1', 'a1', '账号一收藏')]))
    await flushPromises()
    expect(wrapper.text()).toContain('账号二收藏')
    expect(wrapper.text()).not.toContain('账号一收藏')
  })

  it('旧账号请求 401 迟到不影响新账号登录态和列表', async () => {
    const oldRead = deferred<PageResult<PostSummary>>()
    const newRead = deferred<PageResult<PostSummary>>()
    listFavoritesMock.mockImplementation((_query, token) =>
      token === 't1' ? oldRead.promise : newRead.promise,
    )
    const { wrapper, reader } = await mountMe('/me', { reader: READER })
    reader.token = 't2'
    reader.account = 'u2'
    reader.nickname = '乙'
    await flushPromises()

    newRead.resolve(pageResult([makePost('b1', 'b1', '账号二收藏')]))
    await flushPromises()
    oldRead.reject(new ApiError(2000, '登录已过期', 401))
    await flushPromises()

    expect(reader.isLoggedIn).toBe(true)
    expect(reader.token).toBe('t2')
    expect(reader.account).toBe('u2')
    expect(reader.sessionEndReason).toBeNull()
    expect(wrapper.text()).toContain('账号二收藏')
    expect(wrapper.find('[data-login-required]').exists()).toBe(false)
  })

  it('退出登录清空旧列表并展示登录引导，不请求空令牌', async () => {
    listFavoritesMock.mockResolvedValueOnce(
      pageResult([makePost('a1', 'a1', '账号一收藏')]),
    )
    const { wrapper, reader } = await mountMe('/me', { reader: READER })
    expect(wrapper.text()).toContain('账号一收藏')

    reader.logout()
    await flushPromises()

    expect(wrapper.find('[data-login-required]').exists()).toBe(true)
    expect(wrapper.text()).not.toContain('账号一收藏')
    expect(listFavoritesMock).toHaveBeenCalledTimes(1)
  })

  it('未登录时不请求空令牌，登录链接保留完整查询，登录后加载收藏', async () => {
    listFavoritesMock.mockResolvedValueOnce(
      pageResult([makePost('p2', 'p2', '恢复后的收藏')], 2, 11),
    )
    const { wrapper, reader } = await mountMe('/me?page=2&tab=fav')
    expect(listFavoritesMock).not.toHaveBeenCalled()
    const loginLink = wrapper.find('[data-login-link]')
    expect(loginLink.exists()).toBe(true)
    const href = new URL(loginLink.attributes('href') ?? '', 'http://localhost')
    expect(href.pathname).toBe('/login')
    expect(href.searchParams.get('redirect')).toBe('/me?page=2&tab=fav')

    reader.token = 't1'
    reader.account = 'u1'
    reader.nickname = '甲'
    await flushPromises()

    expect(listFavoritesMock).toHaveBeenCalledWith({ page: 2, size: 10 }, 't1')
    expect(wrapper.text()).toContain('恢复后的收藏')
    expect(wrapper.find('[data-login-required]').exists()).toBe(false)
  })

  it('加载收藏遇到 401 时清理当前会话并展示登录引导', async () => {
    listFavoritesMock.mockRejectedValueOnce(new ApiError(2000, '登录已过期', 401))
    const { wrapper, reader } = await mountMe('/me?page=2', { reader: READER })

    expect(reader.isLoggedIn).toBe(false)
    expect(reader.sessionEndReason).toBe('expired')
    expect(wrapper.find('[data-login-required]').exists()).toBe(true)
    expect(wrapper.text()).toContain('登录已过期')
  })

  it('文章链接指向 /posts/{slug}，从带页码的个人中心进入后可返回原分页', async () => {
    listFavoritesMock.mockImplementation((query) =>
      Promise.resolve(
        query.page === 2
          ? pageResult([makePost('p2', 'full-post', '完整文章')], 2, 11)
          : pageResult([makePost('p1', 'first-post', '第一页文章')], 1, 11),
      ),
    )
    const pinia = createPinia()
    setActivePinia(pinia)
    const reader = useReaderStore()
    reader.token = 't1'
    reader.account = 'u1'
    reader.nickname = '甲'
    const router = createTestRouter(MeView)
    await router.push('/me?page=2')
    await router.isReady()
    wrapper = mount(
      { template: '<RouterView />' },
      {
        attachTo: document.body,
        global: { plugins: [pinia, ElementPlus, router] },
      },
    )
    await flushPromises()

    const link = wrapper.find('[data-favorite-link="full-post"]')
    expect(link.attributes('href')).toBe('/posts/full-post')
    await link.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.name).toBe('post')
    expect(router.currentRoute.value.fullPath).toBe('/posts/full-post')

    router.back()
    await flushPromises()
    expect(router.currentRoute.value.fullPath).toBe('/me?page=2')
    await flushPromises()
    expect(listFavoritesMock).toHaveBeenLastCalledWith({ page: 2, size: 10 }, 't1')
    expect(wrapper.text()).toContain('完整文章')
  })

  it('窄屏下列表项纵向排列并保留取消收藏按钮', async () => {
    listFavoritesMock.mockResolvedValueOnce(
      pageResult([makePost('p1', 'narrow', '窄屏文章', '窄屏摘要')]),
    )
    const { wrapper } = await mountMe('/me', { reader: READER })

    const item = wrapper.find('[data-favorite-item="p1"]')
    const layout = item.find('.flex-col')
    expect(layout.exists()).toBe(true)
    expect(layout.classes()).toContain('sm:flex-row')
    expect(item.find('.min-w-0').exists()).toBe(true)
    expect(item.find('[data-unfavorite-button="p1"]').exists()).toBe(true)
    expect(item.find('h3').classes()).toContain('break-words')
  })
})
