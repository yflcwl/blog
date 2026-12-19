import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from './http'
import { getAdminDashboard, type AdminDashboard } from './adminDashboard'

function respondWith(data: unknown) {
  return vi.fn().mockResolvedValue(
    new Response(JSON.stringify({ code: 0, message: 'ok', data }), { status: 200 }),
  )
}

const dashboard: AdminDashboard = {
  startDate: '2026-12-17',
  todayCount: 2,
  sevenDayCount: 3,
  days: [
    { date: '2026-12-13', count: 0, collected: false },
    { date: '2026-12-14', count: 0, collected: false },
    { date: '2026-12-15', count: 0, collected: false },
    { date: '2026-12-16', count: 0, collected: false },
    { date: '2026-12-17', count: 1, collected: true },
    { date: '2026-12-18', count: 0, collected: true },
    { date: '2026-12-19', count: 2, collected: true },
  ],
  topPosts: [
    { id: '101', slug: 'hello-world', title: '你好世界', count: 2 },
  ],
}

describe('后台阅读看板接口', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('使用 GET 请求看板并返回完整字段', async () => {
    const fetchMock = respondWith(dashboard)
    vi.stubGlobal('fetch', fetchMock)

    await expect(getAdminDashboard()).resolves.toEqual(dashboard)
    const [path, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(path).toBe('/api/admin/dashboard')
    expect(init.method).toBe('GET')
  })

  it('后端返回错误时抛出 ApiError', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ code: 2003, message: '没有权限', data: null }), { status: 403 }),
      ),
    )

    const error = await getAdminDashboard().catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).status).toBe(403)
  })
})
