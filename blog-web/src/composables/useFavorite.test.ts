import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { defineComponent, h, ref } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useFavorite } from './useFavorite'
import { addFavorite, getFavoriteStatus, removeFavorite } from '../api/favorites'
import { ApiError } from '../api/http'
import { showToast } from './useToast'
import { useReaderStore } from '../stores/reader'

const routerMocks = vi.hoisted(() => ({
  push: vi.fn(),
  currentRoute: { value: { fullPath: '/posts/p1' } },
}))

vi.mock('../api/favorites', () => ({
  getFavoriteStatus: vi.fn(),
  addFavorite: vi.fn(),
  removeFavorite: vi.fn(),
}))
vi.mock('vue-router', () => ({
  useRouter: () => routerMocks,
}))
vi.mock('./useToast', () => ({
  showToast: vi.fn(),
}))

const getFavoriteStatusMock = vi.mocked(getFavoriteStatus)
const addFavoriteMock = vi.mocked(addFavorite)
const removeFavoriteMock = vi.mocked(removeFavorite)
const showToastMock = vi.mocked(showToast)

type FavoriteResponse = { favorited: boolean }

function deferred<T>() {
  let resolve: (value: T) => void = () => {}
  let reject: (reason?: unknown) => void = () => {}
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

const mountedWrappers: ReturnType<typeof mount>[] = []

function mountFavorite(initialPostId = 'p1', useGetter = false) {
  const postId = ref(initialPostId)
  let favorite: ReturnType<typeof useFavorite> | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        favorite = useFavorite(useGetter ? () => postId.value : postId)
        return () => h('div')
      },
    }),
  )
  mountedWrappers.push(wrapper)
  return { wrapper, postId, favorite: favorite! }
}

function loginReader(token = 't1', account = 'u1', nickname = '甲') {
  const reader = useReaderStore()
  reader.token = token
  reader.nickname = nickname
  reader.account = account
  return reader
}

describe('文章收藏状态', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    setActivePinia(createPinia())
    getFavoriteStatusMock.mockReset()
    getFavoriteStatusMock.mockResolvedValue({ favorited: false })
    addFavoriteMock.mockReset()
    removeFavoriteMock.mockReset()
    showToastMock.mockReset()
    routerMocks.push.mockReset()
    routerMocks.currentRoute.value.fullPath = '/posts/p1'
  })

  afterEach(() => {
    while (mountedWrappers.length) {
      mountedWrappers.pop()!.unmount()
    }
  })

  it('游客不请求接口，点击引导登录并保留完整返回地址，登录后只查询状态', async () => {
    routerMocks.currentRoute.value.fullPath = '/posts/p1?series=java&tab=1#comments'
    const { favorite } = mountFavorite()
    await flushPromises()

    expect(getFavoriteStatusMock).not.toHaveBeenCalled()
    expect(favorite.status.value).toBe('idle')
    expect(favorite.favorited.value).toBe(false)
    expect(favorite.loading.value).toBe(false)
    expect(favorite.pending.value).toBe(false)

    await favorite.toggle()

    expect(addFavoriteMock).not.toHaveBeenCalled()
    expect(removeFavoriteMock).not.toHaveBeenCalled()
    expect(showToastMock).toHaveBeenCalledWith('请先登录后再收藏', 'warning')
    expect(routerMocks.push).toHaveBeenCalledWith({
      name: 'login',
      query: { redirect: '/posts/p1?series=java&tab=1#comments' },
    })

    getFavoriteStatusMock.mockResolvedValueOnce({ favorited: true })
    loginReader('t1', 'u1', '甲')
    await flushPromises()

    expect(getFavoriteStatusMock).toHaveBeenCalledTimes(1)
    expect(getFavoriteStatusMock).toHaveBeenCalledWith('p1', 't1')
    expect(addFavoriteMock).not.toHaveBeenCalled()
    expect(removeFavoriteMock).not.toHaveBeenCalled()
    expect(favorite.favorited.value).toBe(true)
    expect(favorite.status.value).toBe('ready')
  })

  it.each([false, true])('登录后读取服务端收藏状态 %s', async (serverFavorited) => {
    loginReader('t1', 'u1', '甲')
    getFavoriteStatusMock.mockResolvedValueOnce({ favorited: serverFavorited })
    const { favorite } = mountFavorite()
    await flushPromises()

    expect(getFavoriteStatusMock).toHaveBeenCalledWith('p1', 't1')
    expect(favorite.favorited.value).toBe(serverFavorited)
    expect(favorite.status.value).toBe('ready')
    expect(favorite.loading.value).toBe(false)
    expect(favorite.pending.value).toBe(false)
    expect(favorite.failed.value).toBe(false)
  })

  it('支持 getter 形式的文章编号', async () => {
    loginReader()
    getFavoriteStatusMock.mockResolvedValueOnce({ favorited: true })
    const { favorite } = mountFavorite('p9', true)
    await flushPromises()

    expect(getFavoriteStatusMock).toHaveBeenCalledWith('p9', 't1')
    expect(favorite.favorited.value).toBe(true)
  })

  it('点击收藏或取消只在服务端确认成功后更新状态', async () => {
    loginReader()
    getFavoriteStatusMock.mockResolvedValueOnce({ favorited: false })
    const { favorite } = mountFavorite()
    await flushPromises()

    const adding = deferred<FavoriteResponse>()
    addFavoriteMock.mockReturnValueOnce(adding.promise)
    const addTask = favorite.toggle()
    expect(favorite.pending.value).toBe(true)
    expect(favorite.favorited.value).toBe(false)
    expect(addFavoriteMock).toHaveBeenCalledWith('p1', 't1')
    adding.resolve({ favorited: true })
    await addTask
    expect(favorite.favorited.value).toBe(true)
    expect(favorite.pending.value).toBe(false)

    const removing = deferred<FavoriteResponse>()
    removeFavoriteMock.mockReturnValueOnce(removing.promise)
    const removeTask = favorite.toggle()
    expect(favorite.pending.value).toBe(true)
    expect(favorite.favorited.value).toBe(true)
    expect(removeFavoriteMock).toHaveBeenCalledWith('p1', 't1')
    removing.resolve({ favorited: false })
    await removeTask
    expect(favorite.favorited.value).toBe(false)
    expect(favorite.pending.value).toBe(false)
    expect(addFavoriteMock).toHaveBeenCalledTimes(1)
    expect(removeFavoriteMock).toHaveBeenCalledTimes(1)
  })

  it('提交中重复点击只发出一次请求', async () => {
    loginReader()
    getFavoriteStatusMock.mockResolvedValueOnce({ favorited: false })
    const { favorite } = mountFavorite()
    await flushPromises()

    const pendingAdd = deferred<FavoriteResponse>()
    addFavoriteMock.mockReturnValueOnce(pendingAdd.promise)
    const first = favorite.toggle()
    const second = favorite.toggle()
    expect(favorite.pending.value).toBe(true)
    expect(addFavoriteMock).toHaveBeenCalledTimes(1)

    pendingAdd.resolve({ favorited: true })
    await Promise.all([first, second])
    expect(addFavoriteMock).toHaveBeenCalledTimes(1)
    expect(favorite.favorited.value).toBe(true)
    expect(favorite.pending.value).toBe(false)
  })

  it('读取在途时发起切换，旧读取结果不会覆盖切换结果', async () => {
    loginReader()
    const initialRead = deferred<FavoriteResponse>()
    getFavoriteStatusMock.mockReturnValueOnce(initialRead.promise)
    const { favorite } = mountFavorite()
    await flushPromises()
    expect(getFavoriteStatusMock).toHaveBeenCalledWith('p1', 't1')
    expect(favorite.loading.value).toBe(true)

    addFavoriteMock.mockResolvedValueOnce({ favorited: true })
    await favorite.toggle()
    expect(favorite.favorited.value).toBe(true)
    expect(favorite.status.value).toBe('ready')

    initialRead.resolve({ favorited: false })
    await flushPromises()
    expect(favorite.favorited.value).toBe(true)
    expect(favorite.status.value).toBe('ready')
  })

  it('切换失败不重发切换，重新读取核对后恢复服务端确认状态', async () => {
    loginReader()
    getFavoriteStatusMock.mockResolvedValueOnce({ favorited: false })
    const { favorite } = mountFavorite()
    await flushPromises()

    addFavoriteMock.mockRejectedValueOnce(new ApiError(-1, '网络连接失败', 0))
    getFavoriteStatusMock.mockResolvedValueOnce({ favorited: true })
    await favorite.toggle()

    expect(addFavoriteMock).toHaveBeenCalledTimes(1)
    expect(getFavoriteStatusMock).toHaveBeenCalledTimes(2)
    expect(getFavoriteStatusMock).toHaveBeenLastCalledWith('p1', 't1')
    expect(favorite.favorited.value).toBe(true)
    expect(favorite.status.value).toBe('ready')
    expect(favorite.failed.value).toBe(false)
    expect(favorite.pending.value).toBe(false)
    expect(showToastMock).toHaveBeenCalledWith('收藏失败，请稍后再试', 'error')
  })

  it('切换失败且核对也失败时保留已确认状态并进入失败可重试态，重试只核对不重发切换', async () => {
    loginReader()
    getFavoriteStatusMock.mockResolvedValueOnce({ favorited: false })
    const { favorite } = mountFavorite()
    await flushPromises()

    addFavoriteMock.mockRejectedValueOnce(new ApiError(-1, '网络连接失败', 0))
    getFavoriteStatusMock.mockRejectedValueOnce(new ApiError(-1, '网络连接失败', 0))
    await favorite.toggle()

    expect(addFavoriteMock).toHaveBeenCalledTimes(1)
    expect(getFavoriteStatusMock).toHaveBeenCalledTimes(2)
    expect(favorite.favorited.value).toBe(false)
    expect(favorite.status.value).toBe('failed')
    expect(favorite.failed.value).toBe(true)
    expect(favorite.pending.value).toBe(false)

    getFavoriteStatusMock.mockResolvedValueOnce({ favorited: true })
    await favorite.retry()
    expect(addFavoriteMock).toHaveBeenCalledTimes(1)
    expect(getFavoriteStatusMock).toHaveBeenCalledTimes(3)
    expect(favorite.favorited.value).toBe(true)
    expect(favorite.status.value).toBe('ready')
    expect(favorite.failed.value).toBe(false)
  })

  it('失败态下再次触发切换只重新核对，不重发收藏操作', async () => {
    loginReader()
    getFavoriteStatusMock.mockResolvedValueOnce({ favorited: false })
    const { favorite } = mountFavorite()
    await flushPromises()

    addFavoriteMock.mockRejectedValueOnce(new ApiError(-1, '网络连接失败', 0))
    getFavoriteStatusMock.mockRejectedValueOnce(new ApiError(-1, '网络连接失败', 0))
    await favorite.toggle()
    expect(favorite.status.value).toBe('failed')
    expect(addFavoriteMock).toHaveBeenCalledTimes(1)

    getFavoriteStatusMock.mockResolvedValueOnce({ favorited: true })
    await favorite.toggle()
    expect(addFavoriteMock).toHaveBeenCalledTimes(1)
    expect(getFavoriteStatusMock).toHaveBeenCalledTimes(3)
    expect(favorite.favorited.value).toBe(true)
    expect(favorite.status.value).toBe('ready')
  })

  it('读取状态失败进入失败态，手动重试成功后恢复', async () => {
    loginReader()
    getFavoriteStatusMock.mockRejectedValueOnce(new ApiError(500, '服务器错误', 500))
    const { favorite } = mountFavorite()
    await flushPromises()

    expect(favorite.status.value).toBe('failed')
    expect(favorite.failed.value).toBe(true)
    expect(favorite.favorited.value).toBe(false)
    expect(favorite.pending.value).toBe(false)

    getFavoriteStatusMock.mockResolvedValueOnce({ favorited: true })
    await favorite.retry()
    expect(getFavoriteStatusMock).toHaveBeenCalledTimes(2)
    expect(favorite.status.value).toBe('ready')
    expect(favorite.favorited.value).toBe(true)
  })

  it('403 不登出读者，核对失败时保留原收藏状态', async () => {
    loginReader('t1', 'u1', '甲')
    getFavoriteStatusMock.mockResolvedValueOnce({ favorited: true })
    const { favorite } = mountFavorite()
    await flushPromises()

    removeFavoriteMock.mockRejectedValueOnce(new ApiError(2003, '无权限', 403))
    getFavoriteStatusMock.mockRejectedValueOnce(new ApiError(2003, '无权限', 403))
    await favorite.toggle()

    const reader = useReaderStore()
    expect(reader.isLoggedIn).toBe(true)
    expect(reader.token).toBe('t1')
    expect(reader.account).toBe('u1')
    expect(reader.sessionEndReason).toBeNull()
    expect(favorite.favorited.value).toBe(true)
    expect(favorite.status.value).toBe('failed')
    expect(favorite.pending.value).toBe(false)
    expect(removeFavoriteMock).toHaveBeenCalledWith('p1', 't1')
  })

  it('当前令牌 401 时调用 expireSession 清理会话', async () => {
    const reader = loginReader('t1', 'u1', '甲')
    getFavoriteStatusMock.mockResolvedValueOnce({ favorited: false })
    const { favorite } = mountFavorite()
    await flushPromises()

    addFavoriteMock.mockRejectedValueOnce(new ApiError(2000, '登录已过期', 401))
    await favorite.toggle()
    await flushPromises()

    expect(reader.isLoggedIn).toBe(false)
    expect(reader.token).toBe('')
    expect(reader.nickname).toBe('')
    expect(reader.account).toBe('')
    expect(reader.sessionEndReason).toBe('expired')
    expect(reader.lastExpiredToken).toBe('t1')
    expect(favorite.status.value).toBe('idle')
    expect(favorite.favorited.value).toBe(false)
    expect(favorite.pending.value).toBe(false)
  })

  it('请求层先清理会话后，401 仍保持过期状态', async () => {
    const reader = loginReader('t1', 'u1', '甲')
    getFavoriteStatusMock.mockResolvedValueOnce({ favorited: false })
    const { favorite } = mountFavorite()
    await flushPromises()

    addFavoriteMock.mockImplementationOnce(async () => {
      useReaderStore().expireSession('t1')
      throw new ApiError(2000, '登录已过期', 401)
    })
    await favorite.toggle()
    await flushPromises()

    expect(reader.isLoggedIn).toBe(false)
    expect(reader.token).toBe('')
    expect(reader.sessionEndReason).toBe('expired')
    expect(reader.lastExpiredToken).toBe('t1')
    expect(favorite.status.value).toBe('idle')
    expect(favorite.favorited.value).toBe(false)
    expect(favorite.pending.value).toBe(false)
  })

  it('旧令牌的切换 401 迟到不影响新登录账号', async () => {
    const reader = loginReader('t-a', 'u-a', '甲')
    getFavoriteStatusMock.mockResolvedValueOnce({ favorited: false })
    const { favorite } = mountFavorite()
    await flushPromises()

    const oldAdd = deferred<FavoriteResponse>()
    addFavoriteMock.mockReturnValueOnce(oldAdd.promise)
    const toggling = favorite.toggle()
    expect(addFavoriteMock).toHaveBeenCalledWith('p1', 't-a')

    getFavoriteStatusMock.mockResolvedValueOnce({ favorited: true })
    loginReader('t-b', 'u-b', '乙')
    await flushPromises()
    expect(favorite.favorited.value).toBe(true)
    expect(favorite.status.value).toBe('ready')

    oldAdd.reject(new ApiError(2000, '登录已过期', 401))
    await toggling
    await flushPromises()

    expect(reader.isLoggedIn).toBe(true)
    expect(reader.token).toBe('t-b')
    expect(reader.account).toBe('u-b')
    expect(reader.nickname).toBe('乙')
    expect(reader.sessionEndReason).toBeNull()
    expect(reader.lastExpiredToken).toBe('')
    expect(favorite.favorited.value).toBe(true)
    expect(favorite.pending.value).toBe(false)
    expect(showToastMock).not.toHaveBeenCalled()
  })

  it('旧令牌的状态读取 401 迟到不清除新账号会话和状态', async () => {
    const reader = loginReader('t-a', 'u-a', '甲')
    const oldRead = deferred<FavoriteResponse>()
    const newRead = deferred<FavoriteResponse>()
    getFavoriteStatusMock.mockImplementation((_, token) =>
      token === 't-a' ? oldRead.promise : newRead.promise,
    )
    const { favorite } = mountFavorite()
    await flushPromises()

    loginReader('t-b', 'u-b', '乙')
    await flushPromises()
    newRead.resolve({ favorited: true })
    await flushPromises()
    expect(favorite.favorited.value).toBe(true)

    oldRead.reject(new ApiError(2000, '登录已过期', 401))
    await flushPromises()

    expect(reader.isLoggedIn).toBe(true)
    expect(reader.token).toBe('t-b')
    expect(reader.account).toBe('u-b')
    expect(reader.sessionEndReason).toBeNull()
    expect(reader.lastExpiredToken).toBe('')
    expect(favorite.favorited.value).toBe(true)
    expect(favorite.status.value).toBe('ready')
  })

  it('切换文章立即清空状态并重新读取，旧文章的迟到读取不会覆盖新文章', async () => {
    loginReader()
    const firstRead = deferred<FavoriteResponse>()
    const secondRead = deferred<FavoriteResponse>()
    getFavoriteStatusMock.mockImplementation((id) =>
      id === 'p1' ? firstRead.promise : secondRead.promise,
    )
    const { favorite, postId } = mountFavorite('p1')
    await flushPromises()
    expect(getFavoriteStatusMock).toHaveBeenCalledWith('p1', 't1')

    postId.value = 'p2'
    expect(favorite.favorited.value).toBe(false)
    expect(favorite.loading.value).toBe(true)
    await flushPromises()
    expect(getFavoriteStatusMock).toHaveBeenLastCalledWith('p2', 't1')

    secondRead.resolve({ favorited: true })
    await flushPromises()
    expect(favorite.favorited.value).toBe(true)

    firstRead.resolve({ favorited: false })
    await flushPromises()
    expect(favorite.favorited.value).toBe(true)
    expect(favorite.status.value).toBe('ready')
  })

  it('切换文章后旧文章的切换响应不会污染新文章', async () => {
    loginReader()
    getFavoriteStatusMock
      .mockResolvedValueOnce({ favorited: false })
      .mockResolvedValueOnce({ favorited: false })
    const { favorite, postId } = mountFavorite('p1')
    await flushPromises()

    const oldAdd = deferred<FavoriteResponse>()
    addFavoriteMock.mockReturnValueOnce(oldAdd.promise)
    const toggling = favorite.toggle()
    expect(addFavoriteMock).toHaveBeenCalledWith('p1', 't1')

    postId.value = 'p2'
    await flushPromises()
    expect(favorite.favorited.value).toBe(false)
    expect(favorite.pending.value).toBe(false)
    expect(getFavoriteStatusMock).toHaveBeenLastCalledWith('p2', 't1')

    oldAdd.resolve({ favorited: true })
    await toggling
    await flushPromises()
    expect(favorite.favorited.value).toBe(false)
    expect(favorite.pending.value).toBe(false)
  })

  it('切换账号和退出时立即清空旧状态并只读取当前账号', async () => {
    const reader = loginReader('t-a', 'u-a', '甲')
    getFavoriteStatusMock.mockResolvedValueOnce({ favorited: true })
    const { favorite } = mountFavorite()
    await flushPromises()
    expect(favorite.favorited.value).toBe(true)

    const nextRead = deferred<FavoriteResponse>()
    getFavoriteStatusMock.mockReturnValueOnce(nextRead.promise)
    loginReader('t-b', 'u-b', '乙')
    expect(favorite.favorited.value).toBe(false)
    expect(favorite.loading.value).toBe(true)
    expect(favorite.pending.value).toBe(false)
    await flushPromises()
    expect(getFavoriteStatusMock).toHaveBeenLastCalledWith('p1', 't-b')
    nextRead.resolve({ favorited: true })
    await flushPromises()
    expect(favorite.favorited.value).toBe(true)

    reader.logout()
    expect(favorite.favorited.value).toBe(false)
    expect(favorite.status.value).toBe('idle')
    expect(favorite.loading.value).toBe(false)
    const callsAfterLogout = getFavoriteStatusMock.mock.calls.length
    await flushPromises()
    expect(getFavoriteStatusMock).toHaveBeenCalledTimes(callsAfterLogout)
  })

  it('卸载后清理状态，在途响应不会污染状态也不提示错误', async () => {
    loginReader()
    getFavoriteStatusMock.mockResolvedValueOnce({ favorited: false })
    const { wrapper, favorite } = mountFavorite()
    await flushPromises()

    const pendingAdd = deferred<FavoriteResponse>()
    addFavoriteMock.mockReturnValueOnce(pendingAdd.promise)
    const toggling = favorite.toggle()
    expect(favorite.pending.value).toBe(true)

    mountedWrappers.splice(mountedWrappers.indexOf(wrapper), 1)
    wrapper.unmount()
    expect(favorite.status.value).toBe('idle')
    expect(favorite.favorited.value).toBe(false)
    expect(favorite.pending.value).toBe(false)

    pendingAdd.reject(new ApiError(-1, '网络连接失败', 0))
    await toggling
    await flushPromises()

    expect(favorite.status.value).toBe('idle')
    expect(favorite.favorited.value).toBe(false)
    expect(favorite.pending.value).toBe(false)
    expect(showToastMock).not.toHaveBeenCalled()
    expect(getFavoriteStatusMock).toHaveBeenCalledTimes(1)
  })
})
