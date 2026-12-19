import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from './http'
import {
  listAdminComments,
  updateCommentVisibility,
  type AdminCommentItem,
} from './adminComments'

function respondWith(data: unknown) {
  return vi.fn().mockResolvedValue(
    new Response(JSON.stringify({ code: 0, message: 'ok', data }), { status: 200 }),
  )
}

function requested(fetchMock: ReturnType<typeof vi.fn>, callIndex = 0) {
  const [path, init] = fetchMock.mock.calls[callIndex] as [string, RequestInit]
  return { path, init }
}

describe('后台评论接口', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('获取评论列表带上页码、每页条数、文章和可见状态筛选并解析分页结果', async () => {
    const list: AdminCommentItem[] = [
      {
        id: '9007199254740993',
        postId: '42',
        postTitle: '文章标题',
        postSlug: 'post-slug',
        nickname: '读者甲',
        content: '<b>纯文本评论</b>',
        createdAt: '2026-01-02T09:30:00',
        visible: false,
        postReadable: true,
      },
    ]
    const page = { list, page: 2, size: 20, total: 25 }
    const fetchMock = respondWith(page)
    vi.stubGlobal('fetch', fetchMock)

    await expect(listAdminComments(2, 20, { postId: '42', visible: false })).resolves.toEqual(page)
    const { path, init } = requested(fetchMock)
    expect(path).toBe('/api/admin/comments?page=2&size=20&postId=42&visible=false')
    expect(init.method).toBe('GET')
  })

  it('省略 undefined 筛选参数，只发送已提供的参数', async () => {
    const fetchMock = vi.fn().mockImplementation(() =>
      Promise.resolve(
        new Response(JSON.stringify({ code: 0, message: 'ok', data: { list: [], page: 1, size: 10, total: 0 } }), {
          status: 200,
        }),
      ),
    )
    vi.stubGlobal('fetch', fetchMock)

    await listAdminComments(1, 10)
    await listAdminComments(1, 10, { postId: undefined, visible: undefined })
    await listAdminComments(3, 10, { visible: true })
    await listAdminComments(1, 10, { postId: '7' })

    expect(requested(fetchMock, 0).path).toBe('/api/admin/comments?page=1&size=10')
    expect(requested(fetchMock, 1).path).toBe('/api/admin/comments?page=1&size=10')
    expect(requested(fetchMock, 2).path).toBe('/api/admin/comments?page=3&size=10&visible=true')
    expect(requested(fetchMock, 3).path).toBe('/api/admin/comments?page=1&size=10&postId=7')
  })

  it('隐藏评论使用 PUT 发送目标可见状态', async () => {
    const fetchMock = respondWith(null)
    vi.stubGlobal('fetch', fetchMock)

    await expect(updateCommentVisibility('9007199254740993', false)).resolves.toBeUndefined()
    const { path, init } = requested(fetchMock)
    expect(path).toBe('/api/admin/comments/9007199254740993/visibility')
    expect(init.method).toBe('PUT')
    expect(init.body).toBe(JSON.stringify({ visible: false }))
  })

  it('恢复评论使用 PUT 发送 true', async () => {
    const fetchMock = respondWith(null)
    vi.stubGlobal('fetch', fetchMock)

    await expect(updateCommentVisibility('42', true)).resolves.toBeUndefined()
    const { path, init } = requested(fetchMock)
    expect(path).toBe('/api/admin/comments/42/visibility')
    expect(init.method).toBe('PUT')
    expect(init.body).toBe(JSON.stringify({ visible: true }))
  })

  it('后端返回错误时抛出带业务信息的 ApiError', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ code: 3000, message: '评论不存在', data: null }), { status: 404 }),
      ),
    )

    const error = await updateCommentVisibility('999', false).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).code).toBe(3000)
    expect((error as ApiError).message).toBe('评论不存在')
    expect((error as ApiError).status).toBe(404)
  })
})
