import { beforeEach, describe, expect, it, vi } from 'vitest'
import { login } from './auth'

function respondWith(status: number, body: unknown) {
  return vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status }))
}

describe('后台登录', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('登录成功时返回令牌', async () => {
    vi.stubGlobal('fetch', respondWith(200, { code: 0, message: 'ok', data: { token: 't-1' } }))

    await expect(login('admin', 'secret')).resolves.toBe('t-1')

    const [path, init] = (fetch as unknown as ReturnType<typeof vi.fn>).mock.calls[0] as [string, RequestInit]
    expect(path).toBe('/api/admin/auth/login')
    expect(init.method).toBe('POST')
    expect(init.body).toBe(JSON.stringify({ username: 'admin', password: 'secret' }))
  })

  it('密码错误时抛出带错误码的异常', async () => {
    vi.stubGlobal('fetch', respondWith(401, { code: 2000, message: '用户名或密码错误', data: null }))

    const error = await login('admin', 'wrong').catch((e: unknown) => e)
    expect((error as { code: number }).code).toBe(2000)
  })
})
