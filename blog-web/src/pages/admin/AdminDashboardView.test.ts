import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ElementPlus from 'element-plus'
import { createMemoryHistory, createRouter } from 'vue-router'
import AdminDashboardView from './AdminDashboardView.vue'
import { getAdminDashboard, type AdminDashboard } from '../../api/adminDashboard'
import { ApiError } from '../../api/http'

vi.mock('../../api/adminDashboard', () => ({
  getAdminDashboard: vi.fn(),
}))

const getAdminDashboardMock = vi.mocked(getAdminDashboard)

let wrapper: VueWrapper | null = null
const Stub = { render: () => null }

function dashboard(overrides: Partial<AdminDashboard> = {}): AdminDashboard {
  return {
    startDate: '2026-12-17',
    todayCount: 2,
    sevenDayCount: 6,
    days: [
      { date: '2026-12-13', count: 0, collected: false },
      { date: '2026-12-14', count: 0, collected: false },
      { date: '2026-12-15', count: 0, collected: false },
      { date: '2026-12-16', count: 0, collected: false },
      { date: '2026-12-17', count: 1, collected: true },
      { date: '2026-12-18', count: 3, collected: true },
      { date: '2026-12-19', count: 2, collected: true },
    ],
    topPosts: [
      { id: '101', slug: 'hello-world', title: '你好世界', count: 3 },
      { id: '102', slug: 'second-post', title: '第二篇', count: 2 },
    ],
    ...overrides,
  }
}

async function createTestRouter() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/admin/dashboard', name: 'admin-dashboard', component: Stub },
      { path: '/posts/:slug', name: 'post', component: Stub },
    ],
  })
  await router.push('/admin/dashboard')
  await router.isReady()
  return router
}

async function mountView() {
  const router = await createTestRouter()
  wrapper = mount(AdminDashboardView, {
    attachTo: document.body,
    global: { plugins: [ElementPlus, router] },
  })
  await flushPromises()
  return wrapper
}

describe('后台阅读看板页', () => {
  beforeEach(() => {
    getAdminDashboardMock.mockReset()
    wrapper?.unmount()
    wrapper = null
    document.body.innerHTML = ''
  })

  afterEach(() => {
    vi.restoreAllMocks()
    wrapper?.unmount()
    wrapper = null
    document.body.innerHTML = ''
  })

  it('加载期间显示加载状态', async () => {
    let resolveData!: (value: AdminDashboard) => void
    getAdminDashboardMock.mockReturnValue(
      new Promise<AdminDashboard>((resolve) => {
        resolveData = resolve
      }),
    )
    const router = await createTestRouter()
    wrapper = mount(AdminDashboardView, {
      attachTo: document.body,
      global: { plugins: [ElementPlus, router] },
    })
    await flushPromises()

    expect(wrapper.find('[data-dashboard-loading]').exists()).toBe(true)

    resolveData(dashboard())
    await flushPromises()
    expect(wrapper.find('[data-dashboard-loading]').exists()).toBe(false)
  })

  it('加载失败时显示失败状态并可重试', async () => {
    getAdminDashboardMock
      .mockRejectedValueOnce(new ApiError(500, '服务器错误', 500))
      .mockResolvedValueOnce(dashboard())
    const w = await mountView()

    expect(w.text()).toContain('内容加载失败')
    const retry = w.findAll('button').find((button) => button.text() === '重试')
    expect(retry).toBeTruthy()

    await retry!.trigger('click')
    await flushPromises()

    expect(getAdminDashboardMock).toHaveBeenCalledTimes(2)
    expect(w.find('[data-dashboard-today]').exists()).toBe(true)
  })

  it('没有阅读数据时显示空状态和日期序列', async () => {
    getAdminDashboardMock.mockResolvedValue(dashboard({
      startDate: '2026-12-19',
      todayCount: 0,
      sevenDayCount: 0,
      days: [
        { date: '2026-12-13', count: 0, collected: false },
        { date: '2026-12-14', count: 0, collected: false },
        { date: '2026-12-15', count: 0, collected: false },
        { date: '2026-12-16', count: 0, collected: false },
        { date: '2026-12-17', count: 0, collected: false },
        { date: '2026-12-18', count: 0, collected: false },
        { date: '2026-12-19', count: 0, collected: true },
      ],
      topPosts: [],
    }))
    const w = await mountView()

    expect(w.find('[data-dashboard-empty]').exists()).toBe(true)
    expect(w.text()).toContain('近 7 天还没有阅读数据')
    expect(w.find('[data-dashboard-top-empty]').exists()).toBe(true)
    expect(w.findAll('[data-dashboard-day]')).toHaveLength(7)
  })

  it('展示起始日、口径、今日与近七日合计、未采集标记和文章链接', async () => {
    getAdminDashboardMock.mockResolvedValue(dashboard())
    const w = await mountView()

    const text = w.text()
    expect(text).toContain('统计起始日')
    expect(text).toContain('2026-12-17')
    expect(text).toContain('30 分钟')
    expect(text).toContain('阅读次数')
    expect(w.find('[data-dashboard-today]').text()).toContain('2')
    expect(w.find('[data-dashboard-seven-day]').text()).toContain('6')

    const dayRows = w.findAll('[data-dashboard-day]')
    expect(dayRows).toHaveLength(7)
    expect(dayRows[0].attributes('data-collected')).toBe('false')
    expect(dayRows[0].text()).toContain('未采集')
    expect(dayRows[4].attributes('data-collected')).toBe('true')
    expect(dayRows[4].text()).not.toContain('未采集')
    expect(dayRows[6].text()).toContain('2')

    const topPosts = w.findAll('[data-dashboard-top-post]')
    expect(topPosts).toHaveLength(2)
    expect(topPosts[0].text()).toContain('你好世界')
    expect(topPosts[0].text()).toContain('3')
    const link = topPosts[0].find('a')
    expect(link.exists()).toBe(true)
    expect(link.attributes('href')).toBe('/posts/hello-world')
    expect(topPosts[1].text()).toContain('第二篇')
  })

  it('有合计但没有热门文章时显示排行空态', async () => {
    getAdminDashboardMock.mockResolvedValue(dashboard({ topPosts: [] }))
    const w = await mountView()

    expect(w.find('[data-dashboard-top-empty]').exists()).toBe(true)
    expect(w.text()).toContain('近 7 天暂无公开文章阅读')
    expect(w.find('[data-dashboard-empty]').exists()).toBe(false)
  })
})
