import { onScopeDispose, ref, watch, type Ref } from 'vue'
import { useRouter } from 'vue-router'
import { getLikeStatus, toggleLike } from '../api/posts'
import { ApiError } from '../api/http'
import { showToast } from './useToast'
import { useReaderStore } from '../stores/reader'

const LIKED_POSTS_KEY = 'blog.likedPostIds'

/** 兼容旧导入：读取旧的浏览器点赞记录。点赞状态已改为完全由服务端按读者账号提供。 */
export function readLikedIds(storage: Storage): string[] {
  const raw = storage.getItem(LIKED_POSTS_KEY)
  if (!raw) {
    return []
  }
  let stored: unknown
  try {
    stored = JSON.parse(raw)
  } catch {
    return []
  }
  if (!Array.isArray(stored)) {
    return []
  }
  return stored.filter((id): id is string => typeof id === 'string')
}

function isUnauthorizedError(error: unknown): boolean {
  if (error instanceof ApiError) {
    return error.status === 401
  }
  if (!error || typeof error !== 'object') {
    return false
  }
  return (error as { status?: unknown }).status === 401
}

/** 一篇文章的点赞状态。编号、读者身份或令牌变化时会重新从服务端读取。 */
export function useLike(post: Ref<{ id: string; likes: number }>) {
  const router = useRouter()
  const reader = useReaderStore()
  const liked = ref(false)
  const likes = ref(post.value.likes)
  const pending = ref(false)

  // 上下文版本：文章或读者身份变化时递增，旧请求的响应据此丢弃
  let contextVersion = 0
  // 状态读取请求序号：新读取或点赞发起后递增，旧读取结果据此失效
  let statusRequest = 0
  // 点赞操作序号：防止重复点击，并丢弃切换文章后迟到的结果
  let activeToggle = 0
  // 最近一次上下文重置是否来自某个令牌过期，用于识别真实请求链路先清理会话的情况
  let contextResetExpiredToken = ''
  let disposed = false

  function resetForContext() {
    contextVersion += 1
    statusRequest += 1
    activeToggle += 1
    pending.value = false
    liked.value = false
    likes.value = post.value.likes
    contextResetExpiredToken =
      reader.token === '' && reader.sessionEndReason === 'expired'
        ? reader.lastExpiredToken
        : ''
    if (reader.isLoggedIn) {
      void refreshStatus()
    }
  }

  async function refreshStatus() {
    if (!reader.isLoggedIn) {
      return
    }
    const myContext = contextVersion
    const requestId = ++statusRequest
    const postId = post.value.id
    const token = reader.token
    try {
      const result = await getLikeStatus(postId, token)
      if (
        myContext !== contextVersion ||
        requestId !== statusRequest ||
        post.value.id !== postId ||
        reader.token !== token
      ) {
        return
      }
      liked.value = result.liked
      likes.value = result.likes
    } catch (error) {
      if (isUnauthorizedError(error)) {
        reader.expireSession(token)
      }
      // 读取失败时保持当前展示状态，不弹失败提示
    }
  }

  async function verifyAfterFailure(myContext: number, postId: string, token: string) {
    const requestId = ++statusRequest
    try {
      const result = await getLikeStatus(postId, token)
      if (
        myContext !== contextVersion ||
        requestId !== statusRequest ||
        post.value.id !== postId ||
        reader.token !== token
      ) {
        return
      }
      liked.value = result.liked
      likes.value = result.likes
    } catch (error) {
      if (isUnauthorizedError(error)) {
        reader.expireSession(token)
      }
      // 核对也失败时保留原状态，不再重试
    }
  }

  watch(
    () =>
      `${post.value.id}\u0000${
        reader.isLoggedIn ? `${reader.token}\u0000${reader.account}` : ''
      }`,
    () => resetForContext(),
    { immediate: true },
  )

  watch(
    () => post.value.likes,
    (nextLikes) => {
      if (!reader.isLoggedIn) {
        likes.value = nextLikes
      }
    },
  )

  onScopeDispose(() => {
    disposed = true
    contextVersion += 1
    statusRequest += 1
    activeToggle += 1
  })

  async function toggle() {
    if (pending.value) {
      return
    }
    // 点赞需要登录，未登录时引导去登录
    if (!reader.isLoggedIn) {
      showToast('请先登录后再点赞', 'warning')
      router.push({ name: 'login', query: { redirect: router.currentRoute.value.fullPath } })
      return
    }
    const myContext = contextVersion
    const postId = post.value.id
    const token = reader.token
    const account = reader.account
    const toggleId = ++activeToggle
    // 使正在进行的旧状态读取失效
    statusRequest += 1
    pending.value = true
    try {
      const result = await toggleLike(postId, token)
      if (
        myContext !== contextVersion ||
        toggleId !== activeToggle ||
        post.value.id !== postId ||
        reader.token !== token ||
        reader.account !== account
      ) {
        return
      }
      liked.value = result.liked
      likes.value = result.likes
    } catch (error) {
      if (isUnauthorizedError(error)) {
        const tokenWasCurrent = token !== '' && reader.token === token
        const accountWasCurrent = reader.account === account
        const expired = reader.expireSession(token)
        const expiredForThisToken =
          expired || (token !== '' && reader.lastExpiredToken === token)
        const stillCurrentOperation =
          !disposed &&
          myContext === contextVersion &&
          toggleId === activeToggle &&
          post.value.id === postId &&
          ((tokenWasCurrent && accountWasCurrent) ||
            (reader.token === '' &&
              reader.sessionEndReason === 'expired' &&
              reader.lastExpiredToken === token))
        // http 层可能先清理会话并触发本组件重置上下文，仅本次令牌过期且仍在同一篇文章时提示
        const expiredWithContextReset =
          !disposed &&
          post.value.id === postId &&
          contextVersion === myContext + 1 &&
          contextResetExpiredToken === token &&
          reader.token === '' &&
          reader.sessionEndReason === 'expired' &&
          reader.lastExpiredToken === token
        if (expiredForThisToken && (stillCurrentOperation || expiredWithContextReset)) {
          showToast('点赞失败，请稍后再试', 'error')
        }
        return
      }
      if (
        myContext !== contextVersion ||
        toggleId !== activeToggle ||
        post.value.id !== postId ||
        reader.token !== token ||
        reader.account !== account
      ) {
        return
      }
      showToast('点赞失败，请稍后再试', 'error')
      // 结果不明时不重发点赞，重新读取一次服务端状态核对
      await verifyAfterFailure(myContext, postId, token)
    } finally {
      if (myContext === contextVersion && toggleId === activeToggle) {
        pending.value = false
      }
    }
  }

  return { liked, likes, pending, toggle }
}
