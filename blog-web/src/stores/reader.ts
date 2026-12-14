import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { login as loginRequest } from '../api/register'

const TOKEN_KEY = 'blog.readerToken'
const USERNAME_KEY = 'blog.readerUsername'

/**
 * 读者登录状态。令牌保存在浏览器本地存储里，刷新后仍然登录。
 * 点赞与评论接口通过单次请求头传入读者令牌，与后台管理员令牌互不干扰。
 */
export const useReaderStore = defineStore('reader', () => {
  const token = ref(localStorage.getItem(TOKEN_KEY) ?? '')
  const username = ref(localStorage.getItem(USERNAME_KEY) ?? '')
  const isLoggedIn = computed(() => token.value !== '')

  async function login(account: string, password: string) {
    const result = await loginRequest(account, password)
    token.value = result.token
    username.value = result.username
    localStorage.setItem(TOKEN_KEY, result.token)
    localStorage.setItem(USERNAME_KEY, result.username)
  }

  function logout() {
    token.value = ''
    username.value = ''
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(USERNAME_KEY)
  }

  return { token, username, isLoggedIn, login, logout }
})
