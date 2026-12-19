import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setRequestHeaders } from './http'
import { recordPostView, VIEW_VISITOR_ID_KEY } from './views'

function respondWith(data: unknown, status = 200) {
  return vi.fn().mockImplementation(() =>
    Promise.resolve(new Response(JSON.stringify({ code: 0, message: 'ok', data }), { status })),
  )
}

function requested(fetchMock: ReturnType<typeof vi.fn>, index = 0) {
  const [path, init] = fetchMock.mock.calls[index] as [string, RequestInit]
  return { path, init }
}

describe('阅读上报接口', () => {
  beforeEach(() => {
    window.localStorage.clear()
    setRequestHeaders({})
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    setRequestHeaders({})
    window.localStorage.clear()
  })

  it('首次生成并保存随机标识，上报路径和请求体正确且不带认证头', async () => {
    const visitorId = '123e4567-e89b-42d3-a456-426614174000'
    vi.stubGlobal('crypto', {
      randomUUID: vi.fn(() => visitorId),
      getRandomValues: vi.fn(),
    })
    const fetchMock = respondWith({ counted: true })
    vi.stubGlobal('fetch', fetchMock)
    setRequestHeaders({ Authorization: 'Bearer admin-token' })

    await expect(recordPostView('42')).resolves.toEqual({ counted: true })

    expect(window.localStorage.getItem(VIEW_VISITOR_ID_KEY)).toBe(visitorId)
    const { path, init } = requested(fetchMock)
    expect(path).toBe('/api/posts/42/views')
    expect(init.method).toBe('POST')
    expect(init.body).toBe(JSON.stringify({ visitorId }))
    const headers = init.headers as Record<string, string>
    expect(headers['Content-Type']).toBe('application/json')
    expect(headers.Authorization).toBeUndefined()
    expect(Object.keys(headers)).toEqual(['Content-Type'])
  })

  it('再次上报复用已有标识，不再生成新标识', async () => {
    const visitorId = 'stored-visitor-id-0001'
    window.localStorage.setItem(VIEW_VISITOR_ID_KEY, visitorId)
    const randomUUID = vi.fn(() => 'should-not-be-used-0001')
    vi.stubGlobal('crypto', { randomUUID })
    const fetchMock = respondWith({ counted: false })
    vi.stubGlobal('fetch', fetchMock)

    await expect(recordPostView('42')).resolves.toEqual({ counted: false })
    await expect(recordPostView('43')).resolves.toEqual({ counted: false })

    expect(randomUUID).not.toHaveBeenCalled()
    expect(window.localStorage.getItem(VIEW_VISITOR_ID_KEY)).toBe(visitorId)
    expect(requested(fetchMock, 0).path).toBe('/api/posts/42/views')
    expect(requested(fetchMock, 1).path).toBe('/api/posts/43/views')
    expect(requested(fetchMock, 0).init.body).toBe(JSON.stringify({ visitorId }))
    expect(requested(fetchMock, 1).init.body).toBe(JSON.stringify({ visitorId }))
  })

  it('没有 randomUUID 时使用安全随机字节生成符合格式的标识', async () => {
    const bytes = new Uint8Array(16).map((_, index) => index)
    vi.stubGlobal('crypto', {
      getRandomValues: vi.fn((target: Uint8Array) => {
        target.set(bytes)
        return target
      }),
    })
    const fetchMock = respondWith({ counted: true })
    vi.stubGlobal('fetch', fetchMock)

    await expect(recordPostView('7')).resolves.toEqual({ counted: true })

    const saved = window.localStorage.getItem(VIEW_VISITOR_ID_KEY)
    expect(saved).toBe('000102030405060708090a0b0c0d0e0f')
    expect(saved).toMatch(/^[A-Za-z0-9_-]{16,64}$/)
    expect(requested(fetchMock).init.body).toBe(JSON.stringify({ visitorId: saved }))
  })

  it('本地存储被禁用时跳过上报且不发请求', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('storage disabled', 'SecurityError')
    })
    const fetchMock = respondWith({ counted: true })
    vi.stubGlobal('fetch', fetchMock)

    await expect(recordPostView('42')).resolves.toBeNull()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('无法写入本地存储时跳过上报且不发请求', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockReturnValue(null)
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('quota exceeded', 'QuotaExceededError')
    })
    const fetchMock = respondWith({ counted: true })
    vi.stubGlobal('fetch', fetchMock)

    await expect(recordPostView('42')).resolves.toBeNull()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('网络失败或后端报错时吞掉异常并返回 null', async () => {
    window.localStorage.setItem(VIEW_VISITOR_ID_KEY, 'stored-visitor-id-0001')
    const fetchMock = vi.fn().mockRejectedValueOnce(new TypeError('Failed to fetch'))
    vi.stubGlobal('fetch', fetchMock)

    await expect(recordPostView('42')).resolves.toBeNull()

    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ code: 5000, message: '服务端错误', data: null }), { status: 500 }),
    )
    await expect(recordPostView('42')).resolves.toBeNull()
  })
})
