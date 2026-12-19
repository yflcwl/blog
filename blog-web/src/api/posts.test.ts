import { afterEach, describe, expect, it, vi } from 'vitest'
import { addComment, getComments, getPost, getPosts, toggleLike } from './posts'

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

  it('按标签筛选时写进地址参数，中文会被编码', async () => {
    const fetchMock = respondWith({ list: [], page: 1, size: 10, total: 0 })
    vi.stubGlobal('fetch', fetchMock)

    await getPosts({ page: 1, tag: '设计' })

    expect(requestedUrl(fetchMock)).toBe('/api/posts?page=1&size=10&tag=%E8%AE%BE%E8%AE%A1')
  })

  it('按地址名读取一篇的详情', async () => {
    const fetchMock = respondWith({ slug: 'first-post' })
    vi.stubGlobal('fetch', fetchMock)

    await expect(getPost('first-post')).resolves.toEqual({ slug: 'first-post' })
    expect(requestedUrl(fetchMock)).toBe('/api/posts/first-post')
  })

  it('点赞时在请求头带上读者令牌', async () => {
    const fetchMock = respondWith({ liked: true, likes: 1 })
    vi.stubGlobal('fetch', fetchMock)

    await expect(toggleLike('p1', 'reader-token')).resolves.toEqual({ liked: true, likes: 1 })
    const init = fetchMock.mock.calls[0][1] as RequestInit
    expect(init.method).toBe('POST')
    const headers = init.headers as Record<string, string>
    expect(headers.Authorization).toBe('Bearer reader-token')
  })

  it('发表评论时在请求头带上读者令牌', async () => {
    const fetchMock = respondWith({ id: 'c1', nickname: '小明', content: '好文', createdAt: '2026-12-13T16:00:00' })
    vi.stubGlobal('fetch', fetchMock)

    await expect(addComment('p1', '好文', 'reader-token')).resolves.toMatchObject({ nickname: '小明' })
    const init = fetchMock.mock.calls[0][1] as RequestInit
    expect(init.method).toBe('POST')
    const headers = init.headers as Record<string, string>
    expect(headers.Authorization).toBe('Bearer reader-token')
    expect(init.body).toBe(JSON.stringify({ content: '好文' }))
  })

  it('评论列表解析昵称字段', async () => {
    const comments = [{ id: 'c1', nickname: '小明', content: '好文', createdAt: '2026-12-19T10:00:00' }]
    const fetchMock = respondWith(comments)
    vi.stubGlobal('fetch', fetchMock)

    await expect(getComments('p1')).resolves.toEqual(comments)
    expect(requestedUrl(fetchMock)).toBe('/api/posts/p1/comments')
  })
})
