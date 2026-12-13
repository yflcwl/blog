import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useAuthStore } from './auth'

function respondWith(data: unknown, status = 200) {
  return new Response(JSON.stringify({ code: 0, message: 'ok', data }), { status })
}

describe('后台登录状态', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.restoreAllMocks()
    setActivePinia(createPinia())
  })

  it('没有令牌时未登录', () => {
    const auth = useAuthStore()
    expect(auth.isLoggedIn).toBe(false)
  })

  it('本地存储里已有令牌时恢复为已登录', () => {
    localStorage.setItem('blog.adminToken', 't-0')

    const auth = useAuthStore()

    expect(auth.isLoggedIn).toBe(true)
    expect(auth.token).toBe('t-0')
  })

  it('登录成功后保存令牌到本地存储', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(respondWith({ token: 't-1' })))
    const auth = useAuthStore()

    await auth.login('admin', 'secret')

    expect(auth.token).toBe('t-1')
    expect(auth.isLoggedIn).toBe(true)
    expect(localStorage.getItem('blog.adminToken')).toBe('t-1')
  })

  it('登录失败时不改变登录状态', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(respondWith(null, 401)))
    const auth = useAuthStore()

    await auth.login('admin', 'wrong').catch(() => {})

    expect(auth.isLoggedIn).toBe(false)
    expect(localStorage.getItem('blog.adminToken')).toBeNull()
  })

  it('登出后清空令牌和本地存储', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(respondWith({ token: 't-1' })))
    const auth = useAuthStore()
    await auth.login('admin', 'secret')

    await auth.logout()

    expect(auth.isLoggedIn).toBe(false)
    expect(localStorage.getItem('blog.adminToken')).toBeNull()
  })
})
