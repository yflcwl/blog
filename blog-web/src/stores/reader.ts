import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { login as loginRequest, updateNickname as updateNicknameRequest } from '../api/register'
import { setReaderUnauthorizedHandler } from '../api/http'
import {
  clearCommentDrafts,
  clearCommentDraftsExceptAccount,
} from '../utils/commentDraft'

const TOKEN_KEY = 'blog.readerToken'
const NICKNAME_KEY = 'blog.readerNickname'
const ACCOUNT_KEY = 'blog.readerAccount'

type SessionEndReason = 'expired' | 'logout' | null

function normalizeNickname(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function normalizeAccount(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

/** 从 JWT payload 读取 sub，用于旧会话和重新登录后稳定隔离同一用户的草稿。 */
function tokenSubject(token: string): string {
  const parts = token.split('.')
  if (parts.length < 2 || !parts[1]) {
    return ''
  }
  try {
    const normalized = parts[1].replace(/-/g, '+').replace(/_/g, '/')
    const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4)
    const binary = atob(padded)
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0))
    const payload: unknown = JSON.parse(new TextDecoder().decode(bytes))
    if (!payload || typeof payload !== 'object') {
      return ''
    }
    const sub = (payload as { sub?: unknown }).sub
    if (typeof sub === 'string') {
      return sub.trim()
    }
    if (typeof sub === 'number' && Number.isFinite(sub)) {
      return String(sub)
    }
    return ''
  } catch {
    return ''
  }
}

function draftAccountKeyFor(token: string, account: string, nickname: string): string {
  return tokenSubject(token.trim()) || normalizeAccount(account) || normalizeNickname(nickname)
}

/**
 * 读者登录状态。令牌、昵称和账号标识保存在浏览器本地存储里，刷新后仍然登录。
 * 点赞与评论接口通过单次请求头传入读者令牌，与后台管理员令牌互不干扰。
 */
export const useReaderStore = defineStore('reader', () => {
  const storedToken = localStorage.getItem(TOKEN_KEY) ?? ''
  const storedNickname = normalizeNickname(localStorage.getItem(NICKNAME_KEY))
  const token = ref(storedToken)
  const nickname = ref(storedNickname)
  const account = ref(normalizeAccount(localStorage.getItem(ACCOUNT_KEY)))
  const isLoggedIn = computed(() => token.value.trim() !== '' && nickname.value.trim() !== '')
  const sessionEndReason = ref<SessionEndReason>(null)
  const lastExpiredToken = ref('')
  const accountKey = computed(() =>
    draftAccountKeyFor(token.value, account.value, nickname.value),
  )

  function clearLocalSession() {
    token.value = ''
    nickname.value = ''
    account.value = ''
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(NICKNAME_KEY)
    localStorage.removeItem(ACCOUNT_KEY)
  }

  /** 仅当失败请求使用的令牌仍是当前令牌时清理读者会话，避免旧请求迟到登出新账号。 */
  function expireSession(failedToken: string): boolean {
    if (!failedToken || failedToken !== token.value) {
      return false
    }
    clearLocalSession()
    sessionEndReason.value = 'expired'
    lastExpiredToken.value = failedToken
    return true
  }

  // 读者请求携带单次令牌收到 401 时，只清理与该令牌对应的读者会话
  setReaderUnauthorizedHandler((failedToken) => {
    expireSession(failedToken)
  })

  async function login(loginAccount: string, password: string) {
    const result = await loginRequest(loginAccount, password)
    const nextToken = typeof result.token === 'string' ? result.token.trim() : ''
    const nextNickname = normalizeNickname(result.nickname)
    const nextAccount = normalizeAccount(result.username)
    const nextAccountKey = draftAccountKeyFor(nextToken, nextAccount, nextNickname)

    // 换账号时清理不属于新账号的评论草稿，同账号重新登录保留自己的草稿
    clearCommentDraftsExceptAccount(nextAccountKey)

    token.value = nextToken
    nickname.value = nextNickname
    account.value = nextAccount
    sessionEndReason.value = null
    lastExpiredToken.value = ''
    if (nextToken) {
      localStorage.setItem(TOKEN_KEY, nextToken)
    } else {
      localStorage.removeItem(TOKEN_KEY)
    }
    if (nextNickname) {
      localStorage.setItem(NICKNAME_KEY, nextNickname)
    } else {
      localStorage.removeItem(NICKNAME_KEY)
    }
    if (nextAccount) {
      localStorage.setItem(ACCOUNT_KEY, nextAccount)
    } else {
      localStorage.removeItem(ACCOUNT_KEY)
    }
  }

  async function updateNickname(nextNickname: string) {
    const result = await updateNicknameRequest(nextNickname, token.value)
    const normalized = normalizeNickname(result.nickname)
    nickname.value = normalized
    if (normalized) {
      localStorage.setItem(NICKNAME_KEY, normalized)
    } else {
      localStorage.removeItem(NICKNAME_KEY)
    }
  }

  function logout() {
    clearLocalSession()
    sessionEndReason.value = 'logout'
    lastExpiredToken.value = ''
    clearCommentDrafts()
  }

  return {
    token,
    nickname,
    account,
    accountKey,
    isLoggedIn,
    sessionEndReason,
    lastExpiredToken,
    login,
    updateNickname,
    expireSession,
    logout,
  }
})
