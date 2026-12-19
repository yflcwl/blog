import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  addFavorite,
  getFavoriteStatus,
  listFavorites,
  removeFavorite,
} from './favorites'
import { setRequestHeaders } from './http'

function respondWith(data: unknown) {
  return vi.fn().mockResolvedValue(
    new Response(JSON.stringify({ code: 0, message: 'ok', data })),
  )
}

function requestedUrl(fetchMock: ReturnType<typeof vi.fn>) {
  const url = new URL(fetchMock.mock.calls[0][0] as string, 'http://blog.local')
  return url.pathname + url.search
}

describe('收藏接口', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    setRequestHeaders({})
  })

  it('读取收藏状态使用 GET 和单次读者令牌头，不混入管理员请求头', async () => {
    const fetchMock = respondWith({ favorited: true })
    vi.stubGlobal('fetch', fetchMock)
    setRequestHeaders({ Authorization: 'Bearer admin-token' })

    await expect(getFavoriteStatus('p1', 'reader-token')).resolves.toEqual({
      favorited: true,
    })

    expect(requestedUrl(fetchMock)).toBe('/api/me/favorites/p1')
    const init = fetchMock.mock.calls[0][1] as RequestInit
    expect(init.method).toBe('GET')
    expect(init.body).toBeUndefined()
    const headers = init.headers as Record<string, string>
    expect(headers).toEqual({ Authorization: 'Bearer reader-token' })
  })

  it('收藏使用 PUT 请求，返回确认后的收藏状态', async () => {
    const fetchMock = respondWith({ favorited: true })
    vi.stubGlobal('fetch', fetchMock)
    setRequestHeaders({ Authorization: 'Bearer admin-token' })

    await expect(addFavorite('p1', 'reader-token')).resolves.toEqual({
      favorited: true,
    })

    expect(requestedUrl(fetchMock)).toBe('/api/me/favorites/p1')
    const init = fetchMock.mock.calls[0][1] as RequestInit
    expect(init.method).toBe('PUT')
    expect(init.body).toBeUndefined()
    expect(init.headers).toEqual({ Authorization: 'Bearer reader-token' })
  })

  it('取消收藏使用 DELETE 请求，返回确认后的收藏状态', async () => {
    const fetchMock = respondWith({ favorited: false })
    vi.stubGlobal('fetch', fetchMock)
    setRequestHeaders({ Authorization: 'Bearer admin-token' })

    await expect(removeFavorite('p1', 'reader-token')).resolves.toEqual({
      favorited: false,
    })

    expect(requestedUrl(fetchMock)).toBe('/api/me/favorites/p1')
    const init = fetchMock.mock.calls[0][1] as RequestInit
    expect(init.method).toBe('DELETE')
    expect(init.body).toBeUndefined()
    expect(init.headers).toEqual({ Authorization: 'Bearer reader-token' })
  })

  it('分页读取收藏列表时写入页码和每页条数，并只带读者令牌', async () => {
    const fetchMock = respondWith({ list: [], page: 2, size: 5, total: 0 })
    vi.stubGlobal('fetch', fetchMock)
    setRequestHeaders({ Authorization: 'Bearer admin-token' })

    await expect(listFavorites({ page: 2, size: 5 }, 'reader-token')).resolves.toEqual({
      list: [],
      page: 2,
      size: 5,
      total: 0,
    })

    expect(requestedUrl(fetchMock)).toBe('/api/me/favorites?page=2&size=5')
    const init = fetchMock.mock.calls[0][1] as RequestInit
    expect(init.method).toBe('GET')
    expect(init.body).toBeUndefined()
    expect(init.headers).toEqual({ Authorization: 'Bearer reader-token' })
  })

  it('未指定每页条数时使用默认 10 条', async () => {
    const fetchMock = respondWith({ list: [], page: 1, size: 10, total: 0 })
    vi.stubGlobal('fetch', fetchMock)

    await listFavorites({ page: 1 }, 'reader-token')

    expect(requestedUrl(fetchMock)).toBe('/api/me/favorites?page=1&size=10')
  })
})
