import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from './http'
import {
  createAdminSeries,
  getAdminSeries,
  listAdminSeries,
  updateAdminSeries,
  type AdminSeriesDetail,
  type AdminSeriesInput,
  type AdminSeriesItem,
} from './adminSeries'

function respondWith(data: unknown) {
  return vi.fn().mockResolvedValue(
    new Response(JSON.stringify({ code: 0, message: 'ok', data }), { status: 200 }),
  )
}

function requested(fetchMock: ReturnType<typeof vi.fn>) {
  const [path, init] = fetchMock.mock.calls[0] as [string, RequestInit]
  return { path, init }
}

function input(overrides: Partial<AdminSeriesInput> = {}): AdminSeriesInput {
  return {
    name: 'Java 并发',
    slug: 'java-concurrency',
    intro: '按顺序理解并发基础',
    visible: false,
    sortOrder: 10,
    postIds: ['103', '101', '102'],
    ...overrides,
  }
}

describe('后台专栏接口', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('获取专栏列表带上页码和每页条数并解析分页结果', async () => {
    const list: AdminSeriesItem[] = [
      {
        id: 's1',
        name: 'Java 并发',
        slug: 'java-concurrency',
        intro: '简介',
        visible: true,
        sortOrder: 10,
        chapterCount: 3,
        readableCount: 2,
      },
    ]
    const page = { list, page: 2, size: 20, total: 25 }
    const fetchMock = respondWith(page)
    vi.stubGlobal('fetch', fetchMock)

    await expect(listAdminSeries(2, 20)).resolves.toEqual(page)
    const { path, init } = requested(fetchMock)
    expect(path).toBe('/api/admin/series?page=2&size=20')
    expect(init.method).toBe('GET')
  })

  it('读取专栏详情包含有序章节与失效状态', async () => {
    const detail: AdminSeriesDetail = {
      id: 's1',
      name: 'Java 并发',
      slug: 'java-concurrency',
      intro: '按顺序理解并发基础',
      visible: true,
      sortOrder: 10,
      postIds: ['103', '101', '102', '99'],
      chapters: [
        { id: '103', title: '内存模型', slug: 'jmm', state: 'PUBLISHED', readable: true },
        { id: '101', title: '基础', slug: 'base', state: 'PUBLISHED_WITH_CHANGES', readable: true },
        { id: '102', title: '草稿', slug: 'draft', state: 'UNPUBLISHED', readable: false },
        { id: '99', title: '已删除', slug: 'gone', state: 'MISSING', readable: false },
      ],
    }
    const fetchMock = respondWith(detail)
    vi.stubGlobal('fetch', fetchMock)

    await expect(getAdminSeries('s1')).resolves.toEqual(detail)
    const { path, init } = requested(fetchMock)
    expect(path).toBe('/api/admin/series/s1')
    expect(init.method).toBe('GET')
  })

  it('新建专栏发送完整字段并返回编号', async () => {
    const body = input({ visible: false })
    const fetchMock = respondWith({ id: 's9' })
    vi.stubGlobal('fetch', fetchMock)

    await expect(createAdminSeries(body)).resolves.toEqual({ id: 's9' })
    const { path, init } = requested(fetchMock)
    expect(path).toBe('/api/admin/series')
    expect(init.method).toBe('POST')
    expect(init.body).toBe(JSON.stringify(body))
    expect(Object.keys(JSON.parse(init.body as string)).sort()).toEqual(
      ['intro', 'name', 'postIds', 'slug', 'sortOrder', 'visible'],
    )
  })

  it('更新专栏使用 PUT 且支持 postIds 为 null 保留章节', async () => {
    const body = input({ visible: false, postIds: null })
    const fetchMock = respondWith(null)
    vi.stubGlobal('fetch', fetchMock)

    await expect(updateAdminSeries('s1', body)).resolves.toBeUndefined()
    const { path, init } = requested(fetchMock)
    expect(path).toBe('/api/admin/series/s1')
    expect(init.method).toBe('PUT')
    expect(init.body).toBe(JSON.stringify(body))
    expect(JSON.parse(init.body as string).postIds).toBeNull()
  })

  it('后端返回错误时抛出带业务信息的 ApiError', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ code: 4000, message: 'slug 已存在', data: null }), { status: 409 }),
      ),
    )

    const error = await createAdminSeries(input()).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).code).toBe(4000)
    expect((error as ApiError).message).toBe('slug 已存在')
    expect((error as ApiError).status).toBe(409)
  })
})
