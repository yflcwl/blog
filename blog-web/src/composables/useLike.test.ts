import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { defineComponent, h, nextTick, ref } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readLikedIds, useLike } from './useLike'
import { getLikeStatus, toggleLike } from '../api/posts'
import { ApiError } from '../api/http'
import { showToast } from './useToast'
import { useReaderStore } from '../stores/reader'

const routerMocks = vi.hoisted(() => ({
  push: vi.fn(),
  currentRoute: { value: { fullPath: '/posts/p1' } },
}))

vi.mock('../api/posts', () => ({
  toggleLike: vi.fn(),
  getLikeStatus: vi.fn(),
}))
vi.mock('vue-router', () => ({
  useRouter: () => routerMocks,
}))
vi.mock('./useToast', () => ({
  showToast: vi.fn(),
}))

const toggleLikeMock = vi.mocked(toggleLike)
const getLikeStatusMock = vi.mocked(getLikeStatus)
const showToastMock = vi.mocked(showToast)

type LikeState = { liked: boolean; likes: number }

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

/** 挂载一个使用 useLike 的测试组件，返回可变的文章引用。 */
function mountLike(initial: { id: string; likes: number } = { id: 'p1', likes: 10 }) {
  const post = ref(initial)
  let like: ReturnType<typeof useLike> | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        like = useLike(post)
        return () => h('div')
      },
    }),
  )
  mountedWrappers.push(wrapper)
  return { wrapper, post, like: like! }
}

function loginReader(token = 'reader-token', account = 'u1', nickname = '甲') {
  const reader = useReaderStore()
  reader.token = token
  reader.nickname = nickname
  reader.account = account
  return reader
}

describe('点赞', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    setActivePinia(createPinia())
    toggleLikeMock.mockReset()
    getLikeStatusMock.mockReset()
    getLikeStatusMock.mockResolvedValue({ liked: false, likes: 10 })
    showToastMock.mockReset()
    routerMocks.push.mockReset()
    routerMocks.currentRoute.value.fullPath = '/posts/p1'
  })

  afterEach(() => {
    while (mountedWrappers.length) {
      mountedWrappers.pop()!.unmount()
    }
  })

  it('兼容读取旧的浏览器点赞记录', () => {
    localStorage.setItem('blog.likedPostIds', JSON.stringify(['p1', 'p2']))
    expect(readLikedIds(localStorage)).toEqual(['p1', 'p2'])

    localStorage.setItem('blog.likedPostIds', '{bad json')
    expect(readLikedIds(localStorage)).toEqual([])
  })

  it('游客只展示公开计数，不读取点赞状态，点击提示登录并保留返回地址', async () => {
    localStorage.setItem('blog.likedPostIds', JSON.stringify(['p1']))
    routerMocks.currentRoute.value.fullPath = '/posts/p1?tab=1#comments'
    const { like } = mountLike()
    await flushPromises()

    expect(getLikeStatusMock).not.toHaveBeenCalled()
    expect(like.liked.value).toBe(false)
    expect(like.likes.value).toBe(10)
    expect(like.pending.value).toBe(false)

    await like.toggle()

    expect(toggleLikeMock).not.toHaveBeenCalled()
    expect(getLikeStatusMock).not.toHaveBeenCalled()
    expect(showToastMock).toHaveBeenCalledWith('请先登录后再点赞', 'warning')
    expect(routerMocks.push).toHaveBeenCalledWith({
      name: 'login',
      query: { redirect: '/posts/p1?tab=1#comments' },
    })
  })

  it('读者登录且服务端已点赞时显示已赞和最新计数', async () => {
    loginReader('t-1')
    getLikeStatusMock.mockResolvedValueOnce({ liked: true, likes: 3 })
    const { like } = mountLike()
    await flushPromises()

    expect(getLikeStatusMock).toHaveBeenCalledWith('p1', 't-1')
    expect(like.liked.value).toBe(true)
    expect(like.likes.value).toBe(3)
  })

  it('游客登录后自动读取当前文章的点赞状态', async () => {
    const { like } = mountLike()
    await flushPromises()
    expect(getLikeStatusMock).not.toHaveBeenCalled()

    getLikeStatusMock.mockResolvedValueOnce({ liked: true, likes: 4 })
    loginReader('t-1')
    await flushPromises()

    expect(getLikeStatusMock).toHaveBeenCalledWith('p1', 't-1')
    expect(like.liked.value).toBe(true)
    expect(like.likes.value).toBe(4)
  })

  it('A 点赞后切到 B 会重新读取服务端状态，不沿用 A 的浏览器标记', async () => {
    loginReader('t-a', 'u-a', '甲')
    getLikeStatusMock.mockResolvedValueOnce({ liked: false, likes: 10 })
    const { like } = mountLike()
    await flushPromises()

    toggleLikeMock.mockResolvedValueOnce({ liked: true, likes: 11 })
    await like.toggle()
    expect(toggleLikeMock).toHaveBeenCalledWith('p1', 't-a')
    expect(like.liked.value).toBe(true)
    expect(like.likes.value).toBe(11)
    expect(localStorage.getItem('blog.likedPostIds')).toBeNull()

    getLikeStatusMock.mockResolvedValueOnce({ liked: false, likes: 11 })
    loginReader('t-b', 'u-b', '乙')
    await flushPromises()

    expect(getLikeStatusMock).toHaveBeenLastCalledWith('p1', 't-b')
    expect(like.liked.value).toBe(false)
    expect(like.likes.value).toBe(11)
    expect(localStorage.getItem('blog.likedPostIds')).toBeNull()
  })

  it('忽略 localStorage 旧的 blog.likedPostIds 标记，以服务端为准', async () => {
    localStorage.setItem('blog.likedPostIds', JSON.stringify(['p1']))
    loginReader('t-1')
    getLikeStatusMock.mockResolvedValueOnce({ liked: false, likes: 10 })
    const { like } = mountLike()
    await flushPromises()

    expect(like.liked.value).toBe(false)
    expect(like.likes.value).toBe(10)
  })

  it('A 重新挂载或换设备后仍从服务端读取已赞状态', async () => {
    loginReader('t-a-device-1', 'u-a', '甲')
    getLikeStatusMock.mockResolvedValue({ liked: true, likes: 1 })
    const first = mountLike()
    await flushPromises()
    expect(first.like.liked.value).toBe(true)
    expect(first.like.likes.value).toBe(1)
    expect(localStorage.getItem('blog.likedPostIds')).toBeNull()

    loginReader('t-a-device-2', 'u-a', '甲')
    const second = mountLike()
    await flushPromises()

    expect(getLikeStatusMock).toHaveBeenLastCalledWith('p1', 't-a-device-2')
    expect(second.like.liked.value).toBe(true)
    expect(second.like.likes.value).toBe(1)
  })

  it('切换文章重新读取，旧文章的迟到读取不会覆盖新文章', async () => {
    loginReader('t-1')
    const firstRead = deferred<LikeState>()
    const secondRead = deferred<LikeState>()
    getLikeStatusMock.mockImplementation((postId) => (postId === 'p1' ? firstRead.promise : secondRead.promise))
    const { like, post } = mountLike({ id: 'p1', likes: 10 })
    await flushPromises()
    expect(getLikeStatusMock).toHaveBeenCalledWith('p1', 't-1')

    post.value = { id: 'p2', likes: 5 }
    await nextTick()
    await flushPromises()
    expect(getLikeStatusMock).toHaveBeenLastCalledWith('p2', 't-1')
    expect(like.liked.value).toBe(false)
    expect(like.likes.value).toBe(5)

    secondRead.resolve({ liked: true, likes: 7 })
    await flushPromises()
    expect(like.liked.value).toBe(true)
    expect(like.likes.value).toBe(7)

    firstRead.resolve({ liked: false, likes: 10 })
    await flushPromises()
    expect(like.liked.value).toBe(true)
    expect(like.likes.value).toBe(7)
  })

  it('读取在途时点击点赞，旧读取的迟到结果不会覆盖点赞结果', async () => {
    loginReader('t-1')
    const initialRead = deferred<LikeState>()
    getLikeStatusMock.mockReturnValueOnce(initialRead.promise)
    const { like } = mountLike()
    await flushPromises()
    expect(getLikeStatusMock).toHaveBeenCalledWith('p1', 't-1')

    const togglePending = deferred<LikeState>()
    toggleLikeMock.mockReturnValueOnce(togglePending.promise)
    const toggling = like.toggle()
    togglePending.resolve({ liked: true, likes: 11 })
    await toggling
    expect(like.liked.value).toBe(true)
    expect(like.likes.value).toBe(11)

    initialRead.resolve({ liked: false, likes: 10 })
    await flushPromises()
    expect(like.liked.value).toBe(true)
    expect(like.likes.value).toBe(11)
    expect(like.pending.value).toBe(false)
  })

  it('点赞请求在途时重复点击只调用一次', async () => {
    loginReader('t-1')
    getLikeStatusMock.mockResolvedValue({ liked: false, likes: 10 })
    const { like } = mountLike()
    await flushPromises()

    const pendingToggle = deferred<LikeState>()
    toggleLikeMock.mockReturnValueOnce(pendingToggle.promise)
    const first = like.toggle()
    const second = like.toggle()
    expect(like.pending.value).toBe(true)
    expect(toggleLikeMock).toHaveBeenCalledTimes(1)

    pendingToggle.resolve({ liked: true, likes: 11 })
    await Promise.all([first, second])
    expect(toggleLikeMock).toHaveBeenCalledTimes(1)
    expect(like.liked.value).toBe(true)
    expect(like.likes.value).toBe(11)
    expect(like.pending.value).toBe(false)
  })

  it('点赞失败不重发点赞，重新读取服务端状态并恢复', async () => {
    loginReader('t-1')
    getLikeStatusMock.mockResolvedValueOnce({ liked: false, likes: 10 })
    const { like } = mountLike()
    await flushPromises()

    toggleLikeMock.mockRejectedValueOnce(new ApiError(-1, '网络连接失败', 0))
    getLikeStatusMock.mockResolvedValueOnce({ liked: true, likes: 11 })
    await like.toggle()

    expect(toggleLikeMock).toHaveBeenCalledTimes(1)
    expect(getLikeStatusMock).toHaveBeenCalledTimes(2)
    expect(getLikeStatusMock).toHaveBeenLastCalledWith('p1', 't-1')
    expect(like.liked.value).toBe(true)
    expect(like.likes.value).toBe(11)
    expect(like.pending.value).toBe(false)
    expect(showToastMock).toHaveBeenCalledWith('点赞失败，请稍后再试', 'error')
  })

  it('点赞失败后重新读取也失败时保留原状态并结束 pending，不无限重试', async () => {
    loginReader('t-1')
    getLikeStatusMock.mockResolvedValueOnce({ liked: false, likes: 10 })
    const { like } = mountLike()
    await flushPromises()

    const verifyPending = deferred<LikeState>()
    getLikeStatusMock.mockReturnValueOnce(verifyPending.promise)
    toggleLikeMock.mockRejectedValueOnce(new ApiError(-1, '网络连接失败', 0))
    const toggling = like.toggle()
    await flushPromises()

    expect(toggleLikeMock).toHaveBeenCalledTimes(1)
    expect(getLikeStatusMock).toHaveBeenCalledTimes(2)
    verifyPending.reject(new Error('仍然失败'))
    await toggling
    await flushPromises()

    expect(toggleLikeMock).toHaveBeenCalledTimes(1)
    expect(getLikeStatusMock).toHaveBeenCalledTimes(2)
    expect(like.liked.value).toBe(false)
    expect(like.likes.value).toBe(10)
    expect(like.pending.value).toBe(false)
    expect(showToastMock).toHaveBeenCalledTimes(1)
    expect(showToastMock).toHaveBeenCalledWith('点赞失败，请稍后再试', 'error')
  })

  it('当前读者令牌 401 时清理会话并只提示一次', async () => {
    const reader = loginReader('t-1', 'u1', '甲')
    getLikeStatusMock.mockResolvedValueOnce({ liked: false, likes: 10 })
    const { like } = mountLike()
    await flushPromises()

    toggleLikeMock.mockRejectedValueOnce(new ApiError(2000, '登录过期', 401))
    await like.toggle()
    await flushPromises()

    expect(showToastMock).toHaveBeenCalledTimes(1)
    expect(showToastMock).toHaveBeenCalledWith('点赞失败，请稍后再试', 'error')
    expect(reader.isLoggedIn).toBe(false)
    expect(reader.token).toBe('')
    expect(reader.nickname).toBe('')
    expect(reader.account).toBe('')
    expect(reader.sessionEndReason).toBe('expired')
    expect(reader.lastExpiredToken).toBe('t-1')
    expect(localStorage.getItem('blog.readerToken')).toBeNull()
    expect(like.pending.value).toBe(false)
  })

  it('当前令牌 401 且 http 层先清理会话时仍只提示一次并保持过期状态', async () => {
    const reader = loginReader('t-1', 'u1', '甲')
    getLikeStatusMock.mockResolvedValueOnce({ liked: false, likes: 10 })
    const { like } = mountLike()
    await flushPromises()

    toggleLikeMock.mockImplementationOnce(async () => {
      useReaderStore().expireSession('t-1')
      throw new ApiError(2000, '登录过期', 401)
    })
    await like.toggle()
    await flushPromises()

    expect(showToastMock).toHaveBeenCalledTimes(1)
    expect(showToastMock).toHaveBeenCalledWith('点赞失败，请稍后再试', 'error')
    expect(reader.isLoggedIn).toBe(false)
    expect(reader.token).toBe('')
    expect(reader.sessionEndReason).toBe('expired')
    expect(reader.lastExpiredToken).toBe('t-1')
    expect(like.liked.value).toBe(false)
    expect(like.likes.value).toBe(10)
    expect(like.pending.value).toBe(false)
  })

  it('读取状态遇到 401 时清理当前读者会话', async () => {
    const reader = loginReader('t-1', 'u1', '甲')
    getLikeStatusMock.mockRejectedValueOnce(new ApiError(2000, '登录过期', 401))
    const { like } = mountLike()
    await flushPromises()

    expect(reader.isLoggedIn).toBe(false)
    expect(reader.token).toBe('')
    expect(reader.sessionEndReason).toBe('expired')
    expect(like.liked.value).toBe(false)
    expect(like.likes.value).toBe(10)
  })

  it('旧令牌点赞 401 迟到时不影响新登录的账号', async () => {
    const reader = loginReader('t-a', 'u-a', '甲')
    getLikeStatusMock.mockResolvedValueOnce({ liked: false, likes: 10 })
    const { like } = mountLike()
    await flushPromises()

    const oldToggle = deferred<LikeState>()
    toggleLikeMock.mockReturnValueOnce(oldToggle.promise)
    const toggling = like.toggle()
    expect(toggleLikeMock).toHaveBeenCalledWith('p1', 't-a')

    getLikeStatusMock.mockResolvedValueOnce({ liked: true, likes: 2 })
    loginReader('t-b', 'u-b', '乙')
    await flushPromises()
    expect(like.liked.value).toBe(true)
    expect(like.likes.value).toBe(2)

    oldToggle.reject(new ApiError(2000, '登录过期', 401))
    await toggling
    await flushPromises()

    expect(showToastMock).not.toHaveBeenCalled()
    expect(reader.isLoggedIn).toBe(true)
    expect(reader.token).toBe('t-b')
    expect(reader.nickname).toBe('乙')
    expect(reader.account).toBe('u-b')
    expect(reader.sessionEndReason).toBeNull()
    expect(reader.lastExpiredToken).toBe('')
    expect(like.liked.value).toBe(true)
    expect(like.likes.value).toBe(2)
    expect(like.pending.value).toBe(false)
  })

  it('旧令牌点赞 401 迟到且当前会话已是另一账号过期状态时不提示也不污染', async () => {
    const reader = loginReader('t-a', 'u-a', '甲')
    getLikeStatusMock.mockResolvedValueOnce({ liked: false, likes: 10 })
    const { like } = mountLike()
    await flushPromises()

    const oldToggle = deferred<LikeState>()
    toggleLikeMock.mockReturnValueOnce(oldToggle.promise)
    const toggling = like.toggle()
    expect(toggleLikeMock).toHaveBeenCalledWith('p1', 't-a')

    getLikeStatusMock.mockRejectedValueOnce(new ApiError(2000, '登录过期', 401))
    loginReader('t-b', 'u-b', '乙')
    await flushPromises()
    expect(reader.token).toBe('')
    expect(reader.isLoggedIn).toBe(false)
    expect(reader.sessionEndReason).toBe('expired')
    expect(reader.lastExpiredToken).toBe('t-b')

    oldToggle.reject(new ApiError(2000, '登录过期', 401))
    await toggling
    await flushPromises()

    expect(showToastMock).not.toHaveBeenCalled()
    expect(reader.token).toBe('')
    expect(reader.isLoggedIn).toBe(false)
    expect(reader.sessionEndReason).toBe('expired')
    expect(reader.lastExpiredToken).toBe('t-b')
    expect(like.liked.value).toBe(false)
    expect(like.likes.value).toBe(10)
    expect(like.pending.value).toBe(false)
  })

  it('组件卸载时在途点赞 401 迟到不提示也不抛错', async () => {
    loginReader('t-1', 'u1', '甲')
    getLikeStatusMock.mockResolvedValueOnce({ liked: false, likes: 10 })
    const { wrapper, like } = mountLike()
    await flushPromises()

    const pendingToggle = deferred<LikeState>()
    toggleLikeMock.mockReturnValueOnce(pendingToggle.promise)
    const toggling = like.toggle()

    mountedWrappers.splice(mountedWrappers.indexOf(wrapper), 1)
    wrapper.unmount()

    pendingToggle.reject(new ApiError(2000, '登录过期', 401))
    await expect(toggling).resolves.toBeUndefined()
    await flushPromises()

    expect(showToastMock).not.toHaveBeenCalled()
  })

  it('切换文章后旧点赞 401 迟到不提示', async () => {
    loginReader('t-1')
    const firstRead = deferred<LikeState>()
    getLikeStatusMock.mockImplementation((postId) =>
      postId === 'p1' ? firstRead.promise : Promise.resolve({ liked: false, likes: 5 }),
    )
    const { like, post } = mountLike({ id: 'p1', likes: 10 })
    await flushPromises()

    const oldToggle = deferred<LikeState>()
    toggleLikeMock.mockReturnValueOnce(oldToggle.promise)
    const toggling = like.toggle()

    post.value = { id: 'p2', likes: 5 }
    await nextTick()
    await flushPromises()

    oldToggle.reject(new ApiError(2000, '登录过期', 401))
    await toggling
    await flushPromises()

    expect(showToastMock).not.toHaveBeenCalled()
    expect(like.liked.value).toBe(false)
    expect(like.likes.value).toBe(5)
    expect(like.pending.value).toBe(false)
  })

  it('旧令牌的状态读取返回 401 时不清除新账号会话和状态', async () => {
    const reader = loginReader('t-a', 'u-a', '甲')
    const oldRead = deferred<LikeState>()
    const newRead = deferred<LikeState>()
    getLikeStatusMock.mockImplementation((_, token) => (token === 't-a' ? oldRead.promise : newRead.promise))
    const { like } = mountLike()
    await flushPromises()

    loginReader('t-b', 'u-b', '乙')
    await flushPromises()
    newRead.resolve({ liked: true, likes: 2 })
    await flushPromises()
    expect(like.liked.value).toBe(true)

    oldRead.reject(new ApiError(2000, '登录过期', 401))
    await flushPromises()

    expect(reader.isLoggedIn).toBe(true)
    expect(reader.token).toBe('t-b')
    expect(reader.nickname).toBe('乙')
    expect(reader.account).toBe('u-b')
    expect(reader.sessionEndReason).toBeNull()
    expect(like.liked.value).toBe(true)
    expect(like.likes.value).toBe(2)
  })

  it('403 和网络失败都不登出读者', async () => {
    const reader = loginReader('t-1', 'u1', '甲')
    getLikeStatusMock.mockResolvedValue({ liked: false, likes: 10 })
    const { like } = mountLike()
    await flushPromises()

    toggleLikeMock.mockRejectedValueOnce(new ApiError(4030, '无权限', 403))
    await like.toggle()
    await flushPromises()
    expect(reader.isLoggedIn).toBe(true)
    expect(reader.token).toBe('t-1')
    expect(reader.sessionEndReason).toBeNull()
    expect(like.pending.value).toBe(false)

    toggleLikeMock.mockRejectedValueOnce(new ApiError(-1, '网络连接失败', 0))
    await like.toggle()
    await flushPromises()
    expect(reader.isLoggedIn).toBe(true)
    expect(reader.token).toBe('t-1')
    expect(reader.nickname).toBe('甲')
    expect(reader.account).toBe('u1')
    expect(reader.sessionEndReason).toBeNull()
    expect(like.pending.value).toBe(false)
  })

  it('文章切换时旧点赞的迟到响应不会污染新文章', async () => {
    loginReader('t-1')
    const firstRead = deferred<LikeState>()
    getLikeStatusMock.mockImplementation((postId) =>
      postId === 'p1' ? firstRead.promise : Promise.resolve({ liked: false, likes: 5 }),
    )
    const { like, post } = mountLike({ id: 'p1', likes: 10 })
    await flushPromises()

    const oldToggle = deferred<LikeState>()
    toggleLikeMock.mockReturnValueOnce(oldToggle.promise)
    const toggling = like.toggle()

    post.value = { id: 'p2', likes: 5 }
    await nextTick()
    await flushPromises()
    expect(getLikeStatusMock).toHaveBeenLastCalledWith('p2', 't-1')
    expect(like.liked.value).toBe(false)
    expect(like.likes.value).toBe(5)
    expect(like.pending.value).toBe(false)

    oldToggle.resolve({ liked: true, likes: 11 })
    await toggling
    firstRead.resolve({ liked: true, likes: 11 })
    await flushPromises()

    expect(like.liked.value).toBe(false)
    expect(like.likes.value).toBe(5)
    expect(like.pending.value).toBe(false)
  })
})
