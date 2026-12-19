import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import ElementPlus from 'element-plus'
import FavoriteButton from './FavoriteButton.vue'
import { addFavorite, getFavoriteStatus, removeFavorite } from '../api/favorites'
import { ApiError } from '../api/http'
import { showToast } from '../composables/useToast'
import { useReaderStore } from '../stores/reader'

vi.mock('../api/favorites', () => ({
  getFavoriteStatus: vi.fn(),
  addFavorite: vi.fn(),
  removeFavorite: vi.fn(),
}))
vi.mock('../composables/useToast', () => ({
  showToast: vi.fn(),
}))

const getFavoriteStatusMock = vi.mocked(getFavoriteStatus)
const addFavoriteMock = vi.mocked(addFavorite)
const removeFavoriteMock = vi.mocked(removeFavorite)
const showToastMock = vi.mocked(showToast)
const Stub = { render: () => null }

type FavoriteResponse = { favorited: boolean }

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

function createTestRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'home', component: Stub },
      { path: '/me', name: 'me', component: Stub },
      { path: '/login', name: 'login', component: Stub },
      { path: '/posts/:slug', name: 'post', component: Stub },
    ],
  })
}

function loginReader(token = 't1', account = 'u1', nickname = '甲') {
  const reader = useReaderStore()
  reader.token = token
  reader.nickname = nickname
  reader.account = account
  return reader
}

async function mountButton(postId = 'p1', path = '/posts/p1', loggedIn = true) {
  const pinia = createPinia()
  setActivePinia(pinia)
  if (loggedIn) {
    loginReader()
  }
  const router = createTestRouter()
  await router.push(path)
  await router.isReady()
  wrapper = mount(FavoriteButton, {
    props: { postId },
    attachTo: document.body,
    global: { plugins: [pinia, ElementPlus, router] },
  })
  await flushPromises()
  return { wrapper, router }
}

function favoriteButton(w: VueWrapper) {
  return w.find('[data-favorite-button]')
}

function retryButton(w: VueWrapper) {
  return w.find('[data-favorite-retry]')
}

function isDisabled(w: VueWrapper) {
  return favoriteButton(w).attributes('disabled') !== undefined
}

describe('收藏按钮', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    document.body.innerHTML = ''
    getFavoriteStatusMock.mockReset()
    getFavoriteStatusMock.mockResolvedValue({ favorited: false })
    addFavoriteMock.mockReset()
    removeFavoriteMock.mockReset()
    showToastMock.mockReset()
    wrapper?.unmount()
    wrapper = null
  })

  afterEach(() => {
    wrapper?.unmount()
    wrapper = null
    document.body.innerHTML = ''
  })

  it('游客不请求状态，点击收藏跳转登录并保留完整返回地址', async () => {
    const { wrapper, router } = await mountButton(
      'p1',
      '/posts/p1?series=java&tab=1#comments',
      false,
    )

    expect(getFavoriteStatusMock).not.toHaveBeenCalled()
    expect(favoriteButton(wrapper).text()).toContain('收藏')
    expect(favoriteButton(wrapper).text()).not.toContain('已收藏')
    expect(isDisabled(wrapper)).toBe(false)

    await favoriteButton(wrapper).trigger('click')
    await flushPromises()

    expect(addFavoriteMock).not.toHaveBeenCalled()
    expect(removeFavoriteMock).not.toHaveBeenCalled()
    expect(showToastMock).toHaveBeenCalledWith('请先登录后再收藏', 'warning')
    expect(router.currentRoute.value.name).toBe('login')
    expect(router.currentRoute.value.query.redirect).toBe(
      '/posts/p1?series=java&tab=1#comments',
    )
  })

  it('登录后读取中禁用并显示加载状态，读到已收藏显示已收藏', async () => {
    const read = deferred<FavoriteResponse>()
    getFavoriteStatusMock.mockReturnValueOnce(read.promise)
    const { wrapper } = await mountButton()

    expect(getFavoriteStatusMock).toHaveBeenCalledWith('p1', 't1')
    expect(favoriteButton(wrapper).text()).toContain('读取中')
    expect(isDisabled(wrapper)).toBe(true)
    expect(favoriteButton(wrapper).classes()).toContain('is-loading')

    read.resolve({ favorited: true })
    await flushPromises()

    expect(favoriteButton(wrapper).text()).toContain('已收藏')
    expect(favoriteButton(wrapper).classes()).toContain('el-button--primary')
    expect(favoriteButton(wrapper).attributes('aria-pressed')).toBe('true')
    expect(isDisabled(wrapper)).toBe(false)
  })

  it('读到未收藏时显示收藏按钮且可点击', async () => {
    getFavoriteStatusMock.mockResolvedValueOnce({ favorited: false })
    const { wrapper } = await mountButton()

    expect(favoriteButton(wrapper).text()).toContain('收藏')
    expect(favoriteButton(wrapper).text()).not.toContain('已收藏')
    expect(favoriteButton(wrapper).attributes('aria-pressed')).toBe('false')
    expect(isDisabled(wrapper)).toBe(false)
  })

  it('点击切换只在服务端确认后更新，提交中禁用且重复点击只请求一次', async () => {
    getFavoriteStatusMock.mockResolvedValueOnce({ favorited: false })
    const { wrapper } = await mountButton()

    const pendingAdd = deferred<FavoriteResponse>()
    addFavoriteMock.mockReturnValueOnce(pendingAdd.promise)
    await favoriteButton(wrapper).trigger('click')
    await favoriteButton(wrapper).trigger('click')
    await flushPromises()

    expect(addFavoriteMock).toHaveBeenCalledTimes(1)
    expect(addFavoriteMock).toHaveBeenCalledWith('p1', 't1')
    expect(favoriteButton(wrapper).text()).toContain('提交中')
    expect(isDisabled(wrapper)).toBe(true)
    expect(favoriteButton(wrapper).text()).not.toContain('已收藏')

    pendingAdd.resolve({ favorited: true })
    await flushPromises()
    expect(favoriteButton(wrapper).text()).toContain('已收藏')
    expect(isDisabled(wrapper)).toBe(false)

    const pendingRemove = deferred<FavoriteResponse>()
    removeFavoriteMock.mockReturnValueOnce(pendingRemove.promise)
    await favoriteButton(wrapper).trigger('click')
    await flushPromises()

    expect(removeFavoriteMock).toHaveBeenCalledTimes(1)
    expect(removeFavoriteMock).toHaveBeenCalledWith('p1', 't1')
    expect(favoriteButton(wrapper).text()).toContain('提交中')
    expect(isDisabled(wrapper)).toBe(true)

    pendingRemove.resolve({ favorited: false })
    await flushPromises()
    expect(favoriteButton(wrapper).text()).toContain('收藏')
    expect(favoriteButton(wrapper).text()).not.toContain('已收藏')
    expect(isDisabled(wrapper)).toBe(false)
  })

  it('切换失败并核对失败时显示重试入口，点击重试只重新读取状态', async () => {
    getFavoriteStatusMock.mockResolvedValueOnce({ favorited: false })
    const { wrapper } = await mountButton()

    addFavoriteMock.mockRejectedValueOnce(new ApiError(-1, '网络连接失败', 0))
    getFavoriteStatusMock.mockRejectedValueOnce(new ApiError(-1, '网络连接失败', 0))
    await favoriteButton(wrapper).trigger('click')
    await flushPromises()

    expect(addFavoriteMock).toHaveBeenCalledTimes(1)
    expect(getFavoriteStatusMock).toHaveBeenCalledTimes(2)
    expect(showToastMock).toHaveBeenCalledWith('收藏失败，请稍后再试', 'error')
    expect(favoriteButton(wrapper).text()).toContain('收藏')
    expect(isDisabled(wrapper)).toBe(true)
    expect(wrapper.find('[data-favorite-error]').text()).toContain('收藏状态未确认')
    expect(retryButton(wrapper).exists()).toBe(true)

    getFavoriteStatusMock.mockResolvedValueOnce({ favorited: true })
    await retryButton(wrapper).trigger('click')
    await flushPromises()

    expect(addFavoriteMock).toHaveBeenCalledTimes(1)
    expect(getFavoriteStatusMock).toHaveBeenCalledTimes(3)
    expect(favoriteButton(wrapper).text()).toContain('已收藏')
    expect(retryButton(wrapper).exists()).toBe(false)
    expect(isDisabled(wrapper)).toBe(false)
  })

  it('切换文章编号后立即显示新文章状态并忽略旧响应', async () => {
    const first = deferred<FavoriteResponse>()
    const second = deferred<FavoriteResponse>()
    getFavoriteStatusMock.mockImplementation((id) =>
      id === 'p1' ? first.promise : second.promise,
    )
    const { wrapper } = await mountButton('p1')
    expect(getFavoriteStatusMock).toHaveBeenCalledWith('p1', 't1')

    await wrapper.setProps({ postId: 'p2' })
    expect(favoriteButton(wrapper).text()).toContain('读取中')
    await flushPromises()
    expect(getFavoriteStatusMock).toHaveBeenLastCalledWith('p2', 't1')

    second.resolve({ favorited: true })
    await flushPromises()
    expect(favoriteButton(wrapper).text()).toContain('已收藏')

    first.resolve({ favorited: false })
    await flushPromises()
    expect(favoriteButton(wrapper).text()).toContain('已收藏')
  })

  it('当前令牌 401 时退出读者登录态并恢复游客收藏按钮', async () => {
    getFavoriteStatusMock.mockRejectedValueOnce(new ApiError(2000, '登录已过期', 401))
    const { wrapper } = await mountButton()

    const reader = useReaderStore()
    expect(reader.isLoggedIn).toBe(false)
    expect(reader.sessionEndReason).toBe('expired')
    expect(favoriteButton(wrapper).text()).toContain('收藏')
    expect(favoriteButton(wrapper).text()).not.toContain('已收藏')
    expect(isDisabled(wrapper)).toBe(false)
    expect(addFavoriteMock).not.toHaveBeenCalled()
  })
})
