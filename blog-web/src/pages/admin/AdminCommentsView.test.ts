import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ElementPlus, { ElMessage, ElMessageBox } from 'element-plus'
import { createMemoryHistory, createRouter } from 'vue-router'
import AdminCommentsView from './AdminCommentsView.vue'
import {
  listAdminComments,
  updateCommentVisibility,
  type AdminCommentItem,
} from '../../api/adminComments'
import { ApiError } from '../../api/http'
import type { PageResult } from '../../api/types'

vi.mock('../../api/adminComments', () => ({
  listAdminComments: vi.fn(),
  updateCommentVisibility: vi.fn(),
}))

const listCommentsMock = vi.mocked(listAdminComments)
const updateVisibilityMock = vi.mocked(updateCommentVisibility)

const Stub = { render: () => null }

let wrapper: VueWrapper | null = null
let activeRouter: ReturnType<typeof createRouter> | null = null

function commentItem(overrides: Partial<AdminCommentItem> = {}): AdminCommentItem {
  return {
    id: 'c1',
    postId: 'p1',
    postTitle: '文章一',
    postSlug: 'post-one',
    nickname: '读者甲',
    content: '评论正文',
    createdAt: '2026-01-02T09:30:00',
    visible: true,
    postReadable: true,
    ...overrides,
  }
}

function pageOf(
  list: AdminCommentItem[],
  overrides: Partial<PageResult<AdminCommentItem>> = {},
): PageResult<AdminCommentItem> {
  return { list, page: 1, size: 10, total: list.length, ...overrides }
}

async function mountView(path = '/admin/comments') {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/admin/comments', name: 'admin-comments', component: Stub }],
  })
  activeRouter = router
  await router.push(path)
  await router.isReady()
  wrapper = mount(AdminCommentsView, {
    attachTo: document.body,
    global: { plugins: [ElementPlus, router] },
  })
  await flushPromises()
  return wrapper
}

function findRadio(text: string) {
  const label = wrapper!.findAll('label').find((item) => item.text().trim() === text)
  expect(label, `找不到筛选项：${text}`).toBeTruthy()
  return label!.find('input[type="radio"]')
}

function rows() {
  return wrapper!.findAll('[data-comment-item]')
}

function toggleOf(rowIndex: number) {
  const row = rows()[rowIndex]
  expect(row, `找不到第 ${rowIndex + 1} 行评论`).toBeTruthy()
  return row.find('[data-comment-toggle]')
}

describe('后台评论管理页', () => {
  beforeEach(() => {
    listCommentsMock.mockReset()
    updateVisibilityMock.mockReset()
    wrapper?.unmount()
    wrapper = null
    activeRouter = null
    document.body.innerHTML = ''
  })

  afterEach(() => {
    vi.restoreAllMocks()
    wrapper?.unmount()
    wrapper = null
    activeRouter = null
    document.body.innerHTML = ''
  })

  it('加载中显示加载状态，加载后展示文章、评论者、时间和状态', async () => {
    let resolveList: (value: PageResult<AdminCommentItem>) => void = () => {}
    listCommentsMock.mockReturnValue(
      new Promise<PageResult<AdminCommentItem>>((resolve) => {
        resolveList = resolve
      }),
    )
    const w = await mountView('/admin/comments')

    expect(w.find('[data-comments-loading]').exists()).toBe(true)
    expect(w.text()).toContain('评论加载中')

    resolveList(
      pageOf(
        [
          commentItem(),
          commentItem({
            id: 'c2',
            postTitle: '草稿文章',
            postSlug: null,
            nickname: '读者乙',
            content: '被隐藏的评论',
            visible: false,
            postReadable: false,
          }),
        ],
        { total: 2 },
      ),
    )
    await flushPromises()

    expect(listCommentsMock).toHaveBeenCalledWith(1, 10, {})
    expect(rows()).toHaveLength(2)
    const first = rows()[0]
    expect(first.find('[data-comment-post-title]').text()).toBe('文章一')
    expect(first.find('[data-comment-readability]').text()).toBe('可公开')
    expect(first.find('[data-comment-visibility]').text()).toBe('可见')
    expect(first.find('[data-comment-nickname]').text()).toBe('读者甲')
    expect(first.find('[data-comment-time]').text()).toBe('2026-01-02 09:30')
    expect(first.find('[data-comment-content]').text()).toBe('评论正文')
    expect(toggleOf(0).text()).toBe('隐藏')

    const second = rows()[1]
    expect(second.find('[data-comment-readability]').text()).toBe('不可公开')
    expect(second.find('[data-comment-visibility]').text()).toBe('已隐藏')
    expect(second.find('[data-comment-post-slug]').exists()).toBe(false)
    expect(toggleOf(1).text()).toBe('恢复')
    expect(w.find('[data-comment-total]').text()).toContain('2')
  })

  it('空列表显示空状态且不显示分页', async () => {
    listCommentsMock.mockResolvedValue(pageOf([], { total: 0 }))
    const w = await mountView()

    expect(w.text()).toContain('没有符合条件的评论')
    expect(rows()).toHaveLength(0)
    expect(w.find('.el-pagination').exists()).toBe(false)
  })

  it('加载失败显示失败状态并可重试', async () => {
    listCommentsMock
      .mockRejectedValueOnce(new ApiError(500, '服务器错误', 500))
      .mockResolvedValueOnce(pageOf([commentItem({ content: '重试成功评论' })], { total: 1 }))
    const w = await mountView()

    expect(w.text()).toContain('内容加载失败')
    const retry = w.findAll('button').find((button) => button.text() === '重试')
    expect(retry).toBeTruthy()

    await retry!.trigger('click')
    await flushPromises()

    expect(listCommentsMock).toHaveBeenCalledTimes(2)
    expect(w.text()).toContain('重试成功评论')
    expect(w.text()).not.toContain('内容加载失败')
  })

  it('筛选切换回到第 1 页并传递 visible 与 postId，保留分页与总数', async () => {
    listCommentsMock.mockResolvedValue(pageOf([commentItem()], { total: 25 }))
    const w = await mountView('/admin/comments?postId=42&page=2')

    expect(listCommentsMock).toHaveBeenLastCalledWith(2, 10, { postId: '42' })
    expect(w.find('[data-comment-total]').text()).toContain('25')

    await findRadio('已隐藏').setValue(true)
    await flushPromises()

    expect(activeRouter!.currentRoute.value.query).toEqual({ postId: '42', visible: 'false' })
    expect(listCommentsMock).toHaveBeenLastCalledWith(1, 10, { postId: '42', visible: false })

    await findRadio('可见').setValue(true)
    await flushPromises()
    expect(activeRouter!.currentRoute.value.query).toEqual({ postId: '42', visible: 'true' })
    expect(listCommentsMock).toHaveBeenLastCalledWith(1, 10, { postId: '42', visible: true })

    await findRadio('全部').setValue(true)
    await flushPromises()
    expect(activeRouter!.currentRoute.value.query).toEqual({ postId: '42' })
    expect(listCommentsMock).toHaveBeenLastCalledWith(1, 10, { postId: '42' })

    const pageTwo = w.findAll('.el-pager li').find((node) => node.text() === '2')
    expect(pageTwo, '找不到第 2 页按钮').toBeTruthy()
    await pageTwo!.trigger('click')
    await flushPromises()

    expect(activeRouter!.currentRoute.value.query).toEqual({ postId: '42', page: '2' })
    expect(listCommentsMock).toHaveBeenLastCalledWith(2, 10, { postId: '42' })
  })

  it('评论正文以纯文本渲染，HTML 内容不会被解析成节点', async () => {
    const html = '<img src=x onerror="alert(1)"><b>加粗</b> & <script>alert(2)</script>'
    listCommentsMock.mockResolvedValue(pageOf([commentItem({ content: html })]))
    await mountView()

    const content = wrapper!.find('[data-comment-content]')
    expect(content.text()).toBe(html)
    expect(content.find('b').exists()).toBe(false)
    expect(content.find('img').exists()).toBe(false)
    expect(content.find('script').exists()).toBe(false)
  })

  it('隐藏前取消确认时不调用接口且保持原状态', async () => {
    listCommentsMock.mockResolvedValue(pageOf([commentItem()]))
    const confirmSpy = vi.spyOn(ElMessageBox, 'confirm').mockRejectedValue('cancel')
    await mountView()

    await toggleOf(0).trigger('click')
    await flushPromises()

    expect(confirmSpy).toHaveBeenCalledWith(
      expect.stringContaining('隐藏'),
      '隐藏确认',
      expect.objectContaining({ confirmButtonText: '隐藏' }),
    )
    expect(updateVisibilityMock).not.toHaveBeenCalled()
    expect(listCommentsMock).toHaveBeenCalledTimes(1)
    expect(rows()[0].find('[data-comment-visibility]').text()).toBe('可见')
    expect(toggleOf(0).text()).toBe('隐藏')
  })

  it('隐藏提交中只禁用当前行，失败时保持原可见状态并提示错误', async () => {
    listCommentsMock.mockResolvedValue(
      pageOf([commentItem({ id: 'c1' }), commentItem({ id: 'c2', nickname: '读者乙' })]),
    )
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
    const errorSpy = vi.spyOn(ElMessage, 'error').mockImplementation(() => undefined as never)
    let rejectUpdate: (reason?: unknown) => void = () => {}
    updateVisibilityMock.mockReturnValue(
      new Promise<void>((_, reject) => {
        rejectUpdate = reject
      }),
    )
    await mountView()

    await toggleOf(0).trigger('click')
    await flushPromises()

    expect(updateVisibilityMock).toHaveBeenCalledWith('c1', false)
    expect((toggleOf(0).element as HTMLButtonElement).disabled).toBe(true)
    expect((toggleOf(1).element as HTMLButtonElement).disabled).toBe(false)
    await toggleOf(0).trigger('click')
    expect(updateVisibilityMock).toHaveBeenCalledTimes(1)

    rejectUpdate(new ApiError(500, '隐藏失败', 500))
    await flushPromises()

    expect(errorSpy).toHaveBeenCalledWith('隐藏失败')
    expect(rows()[0].find('[data-comment-visibility]').text()).toBe('可见')
    expect(toggleOf(0).text()).toBe('隐藏')
    expect((toggleOf(0).element as HTMLButtonElement).disabled).toBe(false)
    expect(listCommentsMock).toHaveBeenCalledTimes(1)
  })

  it('隐藏成功后刷新当前筛选，第一页清空时显示空状态', async () => {
    listCommentsMock
      .mockResolvedValueOnce(pageOf([commentItem()], { total: 1 }))
      .mockResolvedValueOnce(pageOf([], { total: 0 }))
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
    const successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => undefined as never)
    updateVisibilityMock.mockResolvedValue(undefined)
    const w = await mountView('/admin/comments?visible=true')

    await toggleOf(0).trigger('click')
    await flushPromises()

    expect(updateVisibilityMock).toHaveBeenCalledWith('c1', false)
    expect(successSpy).toHaveBeenCalledWith('已隐藏')
    expect(listCommentsMock).toHaveBeenCalledTimes(2)
    expect(listCommentsMock).toHaveBeenLastCalledWith(1, 10, { visible: true })
    expect(activeRouter!.currentRoute.value.query).toEqual({ visible: 'true' })
    expect(rows()).toHaveLength(0)
    expect(w.text()).toContain('没有符合条件的评论')
  })

  it('当前页最后一行被筛选移出且 page>1 时回退上一页再加载', async () => {
    listCommentsMock
      .mockResolvedValueOnce(pageOf([commentItem()], { page: 2, total: 11 }))
      .mockResolvedValueOnce(pageOf([], { page: 2, total: 10 }))
      .mockResolvedValueOnce(pageOf([commentItem({ id: 'c2', content: '上一页评论' })], { page: 1, total: 10 }))
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
    vi.spyOn(ElMessage, 'success').mockImplementation(() => undefined as never)
    updateVisibilityMock.mockResolvedValue(undefined)
    const w = await mountView('/admin/comments?page=2&visible=true')

    await toggleOf(0).trigger('click')
    await flushPromises()

    expect(updateVisibilityMock).toHaveBeenCalledWith('c1', false)
    expect(listCommentsMock).toHaveBeenCalledTimes(3)
    expect(listCommentsMock.mock.calls[0]).toEqual([2, 10, { visible: true }])
    expect(listCommentsMock.mock.calls[1]).toEqual([2, 10, { visible: true }])
    expect(listCommentsMock.mock.calls[2]).toEqual([1, 10, { visible: true }])
    expect(activeRouter!.currentRoute.value.query).toEqual({ visible: 'true' })
    expect(w.text()).toContain('上一页评论')
  })

  it('恢复操作确认后调用接口并按当前筛选刷新', async () => {
    listCommentsMock
      .mockResolvedValueOnce(
        pageOf([
          commentItem({
            id: 'c1',
            content: '已隐藏评论',
            visible: false,
            postReadable: false,
            postSlug: null,
          }),
        ]),
      )
      .mockResolvedValueOnce(pageOf([], { total: 0 }))
    const confirmSpy = vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
    const successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => undefined as never)
    updateVisibilityMock.mockResolvedValue(undefined)
    const w = await mountView('/admin/comments?visible=false')

    expect(toggleOf(0).text()).toBe('恢复')
    await toggleOf(0).trigger('click')
    await flushPromises()

    expect(confirmSpy).toHaveBeenCalledWith(
      expect.stringContaining('恢复'),
      '恢复确认',
      expect.objectContaining({ confirmButtonText: '恢复' }),
    )
    expect(updateVisibilityMock).toHaveBeenCalledWith('c1', true)
    expect(successSpy).toHaveBeenCalledWith('已恢复')
    expect(listCommentsMock).toHaveBeenCalledTimes(2)
    expect(listCommentsMock).toHaveBeenLastCalledWith(1, 10, { visible: false })
    expect(w.text()).toContain('没有符合条件的评论')
  })
})
