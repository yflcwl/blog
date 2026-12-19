import {
  computed,
  onScopeDispose,
  ref,
  toValue,
  watch,
  type ComputedRef,
  type MaybeRefOrGetter,
  type Ref,
} from 'vue'
import { useRouter } from 'vue-router'
import { addFavorite, getFavoriteStatus, removeFavorite } from '../api/favorites'
import { ApiError } from '../api/http'
import { useReaderStore } from '../stores/reader'
import { showToast } from './useToast'

export type FavoriteStatus = 'idle' | 'loading' | 'ready' | 'failed'

export interface FavoriteController {
  status: Ref<FavoriteStatus>
  loading: ComputedRef<boolean>
  favorited: Ref<boolean>
  pending: Ref<boolean>
  failed: ComputedRef<boolean>
  refresh: () => Promise<void>
  retry: () => Promise<void>
  toggle: () => Promise<void>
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

/**
 * 一篇文章的收藏状态。
 * 只在服务端确认成功后更新；文章、读者账号或令牌变化时立即清空旧状态并重新读取。
 */
export function useFavorite(postId: MaybeRefOrGetter<string>): FavoriteController {
  const router = useRouter()
  const reader = useReaderStore()

  const status = ref<FavoriteStatus>('idle')
  const favorited = ref(false)
  const pending = ref(false)
  const loading = computed(() => status.value === 'loading')
  const failed = computed(() => status.value === 'failed')

  const currentPostId = computed(() => {
    const raw = toValue(postId)
    return typeof raw === 'string' ? raw.trim() : ''
  })

  // 上下文版本：文章或读者身份变化时递增，旧请求响应据此丢弃
  let contextVersion = 0
  // 状态读取请求序号：新读取或切换发起后递增，旧读取结果失效
  let statusRequest = 0
  // 切换操作序号：防止重复提交，并丢弃切换文章后迟到的结果
  let activeToggle = 0
  // 自动刷新标记：同一轮连续变更只合并发起一次读取
  let autoRefreshVersion = 0
  let refreshScheduled = false
  let disposed = false

  function isCurrentContext(
    version: number,
    id: string,
    token: string,
    account: string,
  ): boolean {
    return (
      !disposed &&
      version === contextVersion &&
      currentPostId.value === id &&
      reader.isLoggedIn &&
      reader.token === token &&
      reader.account === account
    )
  }

  function isCurrentToggle(
    version: number,
    toggleId: number,
    id: string,
    token: string,
    account: string,
  ): boolean {
    return (
      isCurrentContext(version, id, token, account) &&
      toggleId === activeToggle
    )
  }

  function scheduleRefresh() {
    autoRefreshVersion = contextVersion
    if (refreshScheduled) {
      return
    }
    refreshScheduled = true
    queueMicrotask(() => {
      refreshScheduled = false
      if (disposed) {
        return
      }
      const version = autoRefreshVersion
      if (version !== contextVersion) {
        return
      }
      autoRefreshVersion = 0
      if (
        !reader.isLoggedIn ||
        !currentPostId.value ||
        pending.value ||
        status.value !== 'loading'
      ) {
        return
      }
      void refreshStatus()
    })
  }

  function resetForContext() {
    contextVersion += 1
    statusRequest += 1
    activeToggle += 1
    autoRefreshVersion = 0
    pending.value = false
    favorited.value = false
    if (!reader.isLoggedIn || !currentPostId.value) {
      status.value = 'idle'
      return
    }
    status.value = 'loading'
    scheduleRefresh()
  }

  async function refreshStatus() {
    if (disposed || pending.value || !reader.isLoggedIn) {
      return
    }
    const id = currentPostId.value
    if (!id) {
      return
    }
    const myContext = contextVersion
    const requestId = ++statusRequest
    const token = reader.token
    const account = reader.account
    status.value = 'loading'
    try {
      const result = await getFavoriteStatus(id, token)
      if (
        requestId !== statusRequest ||
        !isCurrentContext(myContext, id, token, account)
      ) {
        return
      }
      favorited.value = result.favorited === true
      status.value = 'ready'
    } catch (error) {
      if (isUnauthorizedError(error)) {
        reader.expireSession(token)
        return
      }
      if (
        requestId !== statusRequest ||
        !isCurrentContext(myContext, id, token, account)
      ) {
        return
      }
      status.value = 'failed'
    }
  }

  async function refresh() {
    if (disposed || pending.value) {
      return
    }
    if (!reader.isLoggedIn || !currentPostId.value) {
      return
    }
    autoRefreshVersion = 0
    await refreshStatus()
  }

  async function retry() {
    await refresh()
  }

  async function verifyAfterFailure(
    myContext: number,
    toggleId: number,
    id: string,
    token: string,
    account: string,
  ) {
    const requestId = ++statusRequest
    try {
      const result = await getFavoriteStatus(id, token)
      if (
        requestId !== statusRequest ||
        !isCurrentToggle(myContext, toggleId, id, token, account)
      ) {
        return
      }
      favorited.value = result.favorited === true
      status.value = 'ready'
    } catch (error) {
      if (isUnauthorizedError(error)) {
        reader.expireSession(token)
        return
      }
      if (
        requestId !== statusRequest ||
        !isCurrentToggle(myContext, toggleId, id, token, account)
      ) {
        return
      }
      // 核对失败时保留最后一次确认的状态，等待用户手动重试
      status.value = 'failed'
    }
  }

  async function toggle() {
    if (disposed || pending.value) {
      return
    }
    if (!reader.isLoggedIn) {
      showToast('请先登录后再收藏', 'warning')
      await router.push({
        name: 'login',
        query: { redirect: router.currentRoute.value.fullPath },
      })
      return
    }
    const id = currentPostId.value
    if (!id) {
      return
    }
    if (status.value === 'failed') {
      // 上次切换结果未确认时，手动触发只重新核对状态，不自动重发切换
      autoRefreshVersion = 0
      await refreshStatus()
      return
    }
    const myContext = contextVersion
    const token = reader.token
    const account = reader.account
    const shouldRemove = favorited.value
    const toggleId = ++activeToggle
    // 使正在进行的旧状态读取失效
    statusRequest += 1
    autoRefreshVersion = 0
    pending.value = true
    status.value = 'ready'
    try {
      const result = shouldRemove
        ? await removeFavorite(id, token)
        : await addFavorite(id, token)
      if (!isCurrentToggle(myContext, toggleId, id, token, account)) {
        return
      }
      favorited.value = result.favorited === true
      status.value = 'ready'
    } catch (error) {
      if (isUnauthorizedError(error)) {
        reader.expireSession(token)
        return
      }
      if (!isCurrentToggle(myContext, toggleId, id, token, account)) {
        return
      }
      showToast('收藏失败，请稍后再试', 'error')
      // 结果不明时不重发切换，重新读取一次状态核对
      await verifyAfterFailure(myContext, toggleId, id, token, account)
    } finally {
      if (isCurrentToggle(myContext, toggleId, id, token, account)) {
        pending.value = false
      }
    }
  }

  watch(
    () =>
      `${currentPostId.value}\u0000${
        reader.isLoggedIn
          ? `1\u0000${reader.account}\u0000${reader.token}`
          : '0'
      }`,
    () => resetForContext(),
    { immediate: true, flush: 'sync' },
  )

  onScopeDispose(() => {
    disposed = true
    contextVersion += 1
    statusRequest += 1
    activeToggle += 1
    autoRefreshVersion = 0
    status.value = 'idle'
    favorited.value = false
    pending.value = false
  })

  return {
    status,
    loading,
    favorited,
    pending,
    failed,
    refresh,
    retry,
    toggle,
  }
}
