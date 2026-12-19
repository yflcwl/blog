import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { login, register, updateNickname } from './register'

function respondWith(data: unknown, status = 200) {
  return new Response(JSON.stringify({ code: status === 200 ? 0 : 3000, message: 'ok', data }), { status })
}

describe('读者账号接口', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('注册请求提交昵称', async () => {
    const fetchMock = vi.fn().mockResolvedValue(respondWith(null))
    vi.stubGlobal('fetch', fetchMock)

    await register({
      username: 'u1',
      nickname: '昵称甲',
      email: 'a@b.com',
      code: '123456',
      password: 'secret',
    })

    const [path, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(path).toBe('/api/auth/register')
    expect(init.method).toBe('POST')
    expect(JSON.parse(init.body as string)).toMatchObject({
      username: 'u1',
      nickname: '昵称甲',
      email: 'a@b.com',
      code: '123456',
      password: 'secret',
    })
  })

  it('登录响应解析昵称', async () => {
    const payload = { token: 't-1', username: 'u1', email: 'a@b.com', nickname: '昵称甲' }
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(respondWith(payload)))

    await expect(login('a@b.com', 'secret')).resolves.toEqual(payload)
  })

  it('修改昵称时发送 PUT 请求并携带读者令牌', async () => {
    const fetchMock = vi.fn().mockResolvedValue(respondWith({ nickname: '新昵称' }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(updateNickname('新昵称', 'reader-token')).resolves.toEqual({ nickname: '新昵称' })

    const [path, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(path).toBe('/api/auth/nickname')
    expect(init.method).toBe('PUT')
    expect(init.body).toBe(JSON.stringify({ nickname: '新昵称' }))
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer reader-token')
  })
})
