import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { login as loginRequest, logout as logoutRequest } from '../api/auth'
import { setRequestHeaders, setUnauthorizedHandler } from '../api/http'

const TOKEN_KEY = 'blog.adminToken'

function readToken() {
  return localStorage.getItem(TOKEN_KEY) ?? ''
}

/**
 * 后台登录状态。令牌保存在浏览器本地存储里，刷新页面后仍然登录。
 * 登录后每个请求都会带上令牌；请求封装在收到 401 时调用 expire。
 */
export const useAuthStore = defineStore('auth', () => {
  const token = ref(readToken())
  const isLoggedIn = computed(() => token.value !== '')

  // 页面加载时恢复本地存储里的令牌，并让之后收到 401 时清空登录状态
  setRequestHeaders(token.value ? { Authorization: `Bearer ${token.value}` } : {})
  setUnauthorizedHandler(() => {
    token.value = ''
    localStorage.removeItem(TOKEN_KEY)
    setRequestHeaders({})
  })

  async function login(username: string, password: string) {
    const next = await loginRequest(username, password)
    token.value = next
    localStorage.setItem(TOKEN_KEY, next)
    setRequestHeaders({ Authorization: `Bearer ${next}` })
  }

  async function logout() {
    try {
      await logoutRequest()
    } catch {
      // 退出时后端不可用也照常清空本地状态
    }
    token.value = ''
    localStorage.removeItem(TOKEN_KEY)
    setRequestHeaders({})
  }

  return { token, isLoggedIn, login, logout }
})
