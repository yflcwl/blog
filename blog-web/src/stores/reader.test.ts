import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useReaderStore } from './reader'

function respondWith(data: unknown) {
  return new Response(JSON.stringify({ code: 0, message: 'ok', data }), { status: 200 })
}

function loginResponse() {
  return respondWith({
    token: 't-1',
    username: 'u1',
    email: 'u1@test.com',
    nickname: '新昵称',
  })
}

describe('读者登录状态', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.restoreAllMocks()
    setActivePinia(createPinia())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('登录后保存昵称并且不读取旧的 blog.readerUsername', async () => {
    localStorage.setItem('blog.readerUsername', 'old-name')
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(loginResponse()))
    const reader = useReaderStore()

    await reader.login('u1@test.com', 'secret')

    expect(reader.nickname).toBe('新昵称')
    expect(reader.isLoggedIn).toBe(true)
    expect(localStorage.getItem('blog.readerNickname')).toBe('新昵称')
  })

  it('只有旧 blog.readerUsername 时不会显示为已登录昵称', () => {
    localStorage.setItem('blog.readerUsername', 'old-name')
    const reader = useReaderStore()

    expect(reader.isLoggedIn).toBe(false)
    expect(reader.nickname).toBe('')
  })

  it('只有旧 token 和用户名但没有昵称时不算已登录', () => {
    localStorage.setItem('blog.readerToken', 't-old')
    localStorage.setItem('blog.readerUsername', 'old-name')
    const reader = useReaderStore()

    expect(reader.isLoggedIn).toBe(false)
    expect(reader.nickname).toBe('')
  })

  it('登录响应缺少昵称时不保存 undefined 也不进入已登录态', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
      respondWith({ token: 't-1', username: 'u1', email: 'u1@test.com' }),
    ))
    const reader = useReaderStore()

    await reader.login('u1@test.com', 'secret')

    expect(reader.isLoggedIn).toBe(false)
    expect(reader.nickname).toBe('')
    expect(localStorage.getItem('blog.readerNickname')).toBeNull()
  })

  it('本地缓存的昵称为空白时不进入已登录态', () => {
    localStorage.setItem('blog.readerToken', 't-1')
    localStorage.setItem('blog.readerNickname', '   ')
    const reader = useReaderStore()

    expect(reader.isLoggedIn).toBe(false)
  })

  it('修改昵称后更新状态和本地存储', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(loginResponse())
      .mockResolvedValueOnce(respondWith({ nickname: '改后昵称' }))
    vi.stubGlobal('fetch', fetchMock)
    const reader = useReaderStore()
    await reader.login('u1@test.com', 'secret')

    await reader.updateNickname('改后昵称')

    expect(reader.nickname).toBe('改后昵称')
    expect(localStorage.getItem('blog.readerNickname')).toBe('改后昵称')
    const [, init] = fetchMock.mock.calls[1] as [string, RequestInit]
    expect(init.method).toBe('PUT')
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer t-1')
  })

  it('退出登录清空令牌和昵称', async () => {
    localStorage.setItem('blog.readerToken', 't-1')
    localStorage.setItem('blog.readerNickname', '新昵称')
    const reader = useReaderStore()
    expect(reader.isLoggedIn).toBe(true)

    reader.logout()

    expect(reader.isLoggedIn).toBe(false)
    expect(reader.nickname).toBe('')
    expect(localStorage.getItem('blog.readerToken')).toBeNull()
    expect(localStorage.getItem('blog.readerNickname')).toBeNull()
  })
})
