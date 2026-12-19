import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { login as loginRequest, updateNickname as updateNicknameRequest } from '../api/register'

const TOKEN_KEY = 'blog.readerToken'
const NICKNAME_KEY = 'blog.readerNickname'

/**
 * 读者登录状态。令牌和昵称保存在浏览器本地存储里，刷新后仍然登录。
 * 点赞与评论接口通过单次请求头传入读者令牌，与后台管理员令牌互不干扰。
 */
export const useReaderStore = defineStore('reader', () => {
  const token = ref(localStorage.getItem(TOKEN_KEY) ?? '')
  const nickname = ref(localStorage.getItem(NICKNAME_KEY) ?? '')
  const isLoggedIn = computed(() => token.value !== '' && nickname.value !== '')

  async function login(account: string, password: string) {
    const result = await loginRequest(account, password)
    token.value = result.token
    nickname.value = result.nickname
    localStorage.setItem(TOKEN_KEY, result.token)
    localStorage.setItem(NICKNAME_KEY, result.nickname)
  }

  async function updateNickname(nextNickname: string) {
    const result = await updateNicknameRequest(nextNickname, token.value)
    nickname.value = result.nickname
    localStorage.setItem(NICKNAME_KEY, result.nickname)
  }

  function logout() {
    token.value = ''
    nickname.value = ''
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(NICKNAME_KEY)
  }

  return { token, nickname, isLoggedIn, login, updateNickname, logout }
})
