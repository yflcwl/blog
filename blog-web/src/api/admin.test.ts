import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPost, deletePost, getDraft, listPosts, publishPost, saveDraft } from './admin'

function respondWith(body: unknown) {
  return new Response(JSON.stringify({ code: 0, message: 'ok', data: body }), { status: 200 })
}

function requested(fetchMock: ReturnType<typeof vi.fn>) {
  const [path, init] = fetchMock.mock.calls[0] as [string, RequestInit]
  return { path, init }
}

describe('后台文章接口', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('新建文章发送标题并返回编号', async () => {
    const fetchMock = vi.fn().mockResolvedValue(respondWith({ id: '1' }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(createPost('第一篇')).resolves.toEqual({ id: '1' })
    const { path, init } = requested(fetchMock)
    expect(path).toBe('/api/admin/posts')
    expect(init.method).toBe('POST')
    expect(init.body).toBe(JSON.stringify({ title: '第一篇' }))
  })

  it('列表带上页码和每页条数', async () => {
    const fetchMock = vi.fn().mockResolvedValue(respondWith({ list: [], page: 1, size: 10, total: 0 }))
    vi.stubGlobal('fetch', fetchMock)

    await listPosts(2, 20)
    expect(requested(fetchMock).path).toBe('/api/admin/posts?page=2&size=20')
  })

  it('列表带上状态筛选', async () => {
    const fetchMock = vi.fn().mockResolvedValue(respondWith({ list: [], page: 1, size: 10, total: 0 }))
    vi.stubGlobal('fetch', fetchMock)

    await listPosts(1, 10, 'PUBLISHED_WITH_CHANGES')
    expect(requested(fetchMock).path).toBe('/api/admin/posts?page=1&size=10&state=PUBLISHED_WITH_CHANGES')
  })

  it('列表筛选为 ALL 时不发送 state 参数', async () => {
    const fetchMock = vi.fn().mockResolvedValue(respondWith({ list: [], page: 1, size: 10, total: 0 }))
    vi.stubGlobal('fetch', fetchMock)

    await listPosts(2, 20, 'ALL')
    expect(requested(fetchMock).path).toBe('/api/admin/posts?page=2&size=20')
  })

  it('读取工作副本使用 GET', async () => {
    const draft = { postId: '1', title: '', slug: '', excerpt: '', contentMd: '', tags: '', featured: false, updatedAt: null }
    const fetchMock = vi.fn().mockResolvedValue(respondWith(draft))
    vi.stubGlobal('fetch', fetchMock)

    await getDraft('1')
    const { path, init } = requested(fetchMock)
    expect(path).toBe('/api/admin/posts/1/draft')
    expect(init.method).toBe('GET')
  })

  it('保存工作副本使用 PUT', async () => {
    const draft = { postId: '1', title: '标题', slug: '', excerpt: '', contentMd: '', tags: '', featured: false, updatedAt: null }
    const fetchMock = vi.fn().mockResolvedValue(respondWith(draft))
    vi.stubGlobal('fetch', fetchMock)

    await saveDraft('1', { title: '标题', slug: '', excerpt: '', contentMd: '', tags: '', featured: false })
    const { path, init } = requested(fetchMock)
    expect(path).toBe('/api/admin/posts/1/draft')
    expect(init.method).toBe('PUT')
  })

  it('发布使用 POST', async () => {
    const fetchMock = vi.fn().mockResolvedValue(respondWith({}))
    vi.stubGlobal('fetch', fetchMock)

    await publishPost('1')
    expect(requested(fetchMock).path).toBe('/api/admin/posts/1/publish')
    expect(requested(fetchMock).init.method).toBe('POST')
  })

  it('删除使用 DELETE', async () => {
    const fetchMock = vi.fn().mockResolvedValue(respondWith({}))
    vi.stubGlobal('fetch', fetchMock)

    await deletePost('1')
    expect(requested(fetchMock).path).toBe('/api/admin/posts/1')
    expect(requested(fetchMock).init.method).toBe('DELETE')
  })
})
