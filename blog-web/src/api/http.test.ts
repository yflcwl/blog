import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError, http } from './http'

function respondWith(status: number, body: unknown) {
  return vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status }))
}

describe('http 请求封装', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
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
})
