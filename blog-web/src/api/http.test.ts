import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError, http, setRequestHeaders, setUnauthorizedHandler } from './http'

function respondWith(status: number, body: unknown) {
  return vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status }))
}

describe('http 请求封装', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    setRequestHeaders({})
    setUnauthorizedHandler(null)
  })

  it('code 为 0 时返回 data', async () => {
    vi.stubGlobal('fetch', respondWith(200, { code: 0, message: 'ok', data: { id: '1' } }))

    await expect(http.get<{ id: string }>('/api/x')).resolves.toEqual({ id: '1' })
  })

  it('业务错误时抛出带错误码的异常', async () => {
    vi.stubGlobal('fetch', respondWith(404, { code: 3000, message: '文章不存在', data: null }))

    const error = await http.get('/api/x').catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).code).toBe(3000)
    expect((error as ApiError).message).toBe('文章不存在')
  })

  it('网络错误时也抛出同一种异常', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))

    const error = await http.get('/api/x').catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).code).toBe(-1)
  })

  it('响应不是接口格式时抛出异常', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('<html>', { status: 502 })))

    const error = await http.get('/api/x').catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).status).toBe(502)
  })

  it('带请求体的请求会设置内容类型并发送 JSON', async () => {
    const fetchMock = respondWith(200, { code: 0, message: 'ok', data: null })
    vi.stubGlobal('fetch', fetchMock)

    await http.post('/api/x', { clientId: 'a' })

    const [path, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(path).toBe('/api/x')
    expect(init.method).toBe('POST')
    expect((init.headers as Record<string, string>)['Content-Type']).toBe('application/json')
    expect(init.body).toBe(JSON.stringify({ clientId: 'a' }))
  })

  it('上传 FormData 时不设置 JSON 内容类型，并在后台接口保留认证头', async () => {
    const fetchMock = respondWith(200, { code: 0, message: 'ok', data: { url: 'https://cdn.example.com/a.png' } })
    vi.stubGlobal('fetch', fetchMock)
    setRequestHeaders({ Authorization: 'Bearer t-1' })
    const form = new FormData()
    form.append('file', new File(['x'], 'a.png', { type: 'image/png' }))

    await http.post('/api/admin/uploads', form)

    const [path, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(path).toBe('/api/admin/uploads')
    expect(init.method).toBe('POST')
    expect(init.body).toBe(form)
    const headers = init.headers as Record<string, string>
    expect(headers.Authorization).toBe('Bearer t-1')
    expect(headers['Content-Type']).toBeUndefined()
  })

  it('公开接口不附带管理员认证头，读者端 401 不触发管理员登出回调', async () => {
    const fetchMock = respondWith(401, { code: 2000, message: '未登录', data: null })
    const onAdminUnauthorized = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    setRequestHeaders({ Authorization: 'Bearer admin-token' })
    setUnauthorizedHandler(onAdminUnauthorized)

    await http.post('/api/auth/login', { account: 'u', password: 'bad' }).catch(() => {})

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect((init.headers as Record<string, string>).Authorization).toBeUndefined()
    expect(onAdminUnauthorized).not.toHaveBeenCalled()

    await http.get('/api/admin/posts').catch(() => {})
    expect(onAdminUnauthorized).toHaveBeenCalledTimes(1)
  })

  it('PUT 请求支持单次请求头且不会附带管理员令牌', async () => {
    const fetchMock = respondWith(200, { code: 0, message: 'ok', data: { nickname: '小明' } })
    vi.stubGlobal('fetch', fetchMock)
    setRequestHeaders({ Authorization: 'Bearer admin-token' })

    await http.put('/api/auth/nickname', { nickname: '小明' }, { Authorization: 'Bearer reader-token' })

    const [path, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(path).toBe('/api/auth/nickname')
    expect(init.method).toBe('PUT')
    expect(init.body).toBe(JSON.stringify({ nickname: '小明' }))
    const headers = init.headers as Record<string, string>
    expect(headers.Authorization).toBe('Bearer reader-token')
    expect(headers['Content-Type']).toBe('application/json')
  })
})
