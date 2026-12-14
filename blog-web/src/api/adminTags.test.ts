import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from './http'
import { createTag, deleteTag, listAdminTags, renameTag } from './adminTags'

function respondWith(data: unknown) {
  return vi.fn().mockResolvedValue(
    new Response(JSON.stringify({ code: 0, message: 'ok', data }), { status: 200 }),
  )
}

function requested(fetchMock: ReturnType<typeof vi.fn>) {
  const [path, init] = fetchMock.mock.calls[0] as [string, RequestInit]
  return { path, init }
}

describe('后台标签接口', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('获取标签列表返回名称和文章数量', async () => {
    const tags = [
      { id: '1', name: 'Java', count: 3 },
      { id: '2', name: '未使用', count: 0 },
    ]
    const fetchMock = respondWith(tags)
    vi.stubGlobal('fetch', fetchMock)

    await expect(listAdminTags()).resolves.toEqual(tags)
    const { path, init } = requested(fetchMock)
    expect(path).toBe('/api/admin/tags')
    expect(init.method).toBe('GET')
  })

  it('新建标签发送名称并返回编号', async () => {
    const fetchMock = respondWith({ id: '9' })
    vi.stubGlobal('fetch', fetchMock)

    await expect(createTag('Java')).resolves.toEqual({ id: '9' })
    const { path, init } = requested(fetchMock)
    expect(path).toBe('/api/admin/tags')
    expect(init.method).toBe('POST')
    expect(init.body).toBe(JSON.stringify({ name: 'Java' }))
  })

  it('改名使用 PUT 并发送新名称', async () => {
    const fetchMock = respondWith(null)
    vi.stubGlobal('fetch', fetchMock)

    await expect(renameTag('9', 'JavaEE')).resolves.toBeUndefined()
    const { path, init } = requested(fetchMock)
    expect(path).toBe('/api/admin/tags/9')
    expect(init.method).toBe('PUT')
    expect(init.body).toBe(JSON.stringify({ name: 'JavaEE' }))
  })

  it('删除使用 DELETE', async () => {
    const fetchMock = respondWith(null)
    vi.stubGlobal('fetch', fetchMock)

    await expect(deleteTag('9')).resolves.toBeUndefined()
    const { path, init } = requested(fetchMock)
    expect(path).toBe('/api/admin/tags/9')
    expect(init.method).toBe('DELETE')
  })

  it('后端返回错误时抛出带业务信息的 ApiError', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ code: 4001, message: '标签已存在', data: null }), { status: 409 }),
      ),
    )

    const error = await createTag('Java').catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).code).toBe(4001)
    expect((error as ApiError).message).toBe('标签已存在')
    expect((error as ApiError).status).toBe(409)
  })
})
