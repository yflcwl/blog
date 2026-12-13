import { afterEach, describe, expect, it, vi } from 'vitest'
import { getPost, getPosts, toggleLike } from './posts'

function respondWith(data: unknown) {
  return vi.fn().mockResolvedValue(new Response(JSON.stringify({ code: 0, message: 'ok', data })))
}

function requestedUrl(fetchMock: ReturnType<typeof vi.fn>) {
  const url = new URL(fetchMock.mock.calls[0][0] as string, 'http://blog.local')
  return url.pathname + url.search
}

describe('文章接口', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('没有筛选条件时只带页码和每页条数', async () => {
    const fetchMock = respondWith({ list: [], page: 2, size: 10, total: 0 })
    vi.stubGlobal('fetch', fetchMock)

    await getPosts({ page: 2 })

    expect(requestedUrl(fetchMock)).toBe('/api/posts?page=2&size=10')
  })

  it('按分类和标签筛选时写进地址参数，中文会被编码', async () => {
    const fetchMock = respondWith({ list: [], page: 1, size: 10, total: 0 })
    vi.stubGlobal('fetch', fetchMock)

    await getPosts({ page: 1, category: 'design', tag: '设计' })

    expect(requestedUrl(fetchMock)).toBe('/api/posts?page=1&size=10&category=design&tag=%E8%AE%BE%E8%AE%A1')
  })

  it('按地址名读取一篇的详情', async () => {
    const fetchMock = respondWith({ slug: 'first-post' })
    vi.stubGlobal('fetch', fetchMock)

    await expect(getPost('first-post')).resolves.toEqual({ slug: 'first-post' })
    expect(requestedUrl(fetchMock)).toBe('/api/posts/first-post')
  })

  it('点赞时在请求体中带上浏览器标识', async () => {
    const fetchMock = respondWith({ liked: true, likes: 1 })
    vi.stubGlobal('fetch', fetchMock)

    await expect(toggleLike('p1', 'browser-1')).resolves.toEqual({ liked: true, likes: 1 })
    const init = fetchMock.mock.calls[0][1] as RequestInit
    expect(init.method).toBe('POST')
    expect(init.body).toBe(JSON.stringify({ clientId: 'browser-1' }))
  })
})
