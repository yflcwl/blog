import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ElementPlus, { ElMessage } from 'element-plus'
import { createMemoryHistory, createRouter } from 'vue-router'
import AdminSeriesView from './AdminSeriesView.vue'
import {
  createAdminSeries,
  getAdminSeries,
  listAdminSeries,
  updateAdminSeries,
  type AdminSeriesChapter,
  type AdminSeriesDetail,
  type AdminSeriesItem,
} from '../../api/adminSeries'
import { deletePost, listPosts, type AdminPostItem } from '../../api/admin'
import { ApiError } from '../../api/http'
import type { PageResult } from '../../api/types'

vi.mock('../../api/adminSeries', () => ({
  listAdminSeries: vi.fn(),
  getAdminSeries: vi.fn(),
  createAdminSeries: vi.fn(),
  updateAdminSeries: vi.fn(),
}))
vi.mock('../../api/admin', () => ({
  listPosts: vi.fn(),
  deletePost: vi.fn(),
}))

const listSeriesMock = vi.mocked(listAdminSeries)
const getSeriesMock = vi.mocked(getAdminSeries)
const createSeriesMock = vi.mocked(createAdminSeries)
const updateSeriesMock = vi.mocked(updateAdminSeries)
const listPostsMock = vi.mocked(listPosts)
const deletePostMock = vi.mocked(deletePost)

const Stub = { render: () => null }

let wrapper: VueWrapper | null = null
let activeRouter: ReturnType<typeof createRouter> | null = null

function seriesItem(overrides: Partial<AdminSeriesItem> = {}): AdminSeriesItem {
  return {
    id: 's1',
    name: 'Java 并发',
    slug: 'java-concurrency',
    intro: '按顺序理解并发基础',
    visible: false,
    sortOrder: 10,
    chapterCount: 0,
    readableCount: 0,
    ...overrides,
  }
}

function chapter(overrides: Partial<AdminSeriesChapter> = {}): AdminSeriesChapter {
  return {
    id: 'p1',
    title: '文章',
    slug: 'post',
    state: 'PUBLISHED',
    readable: true,
    ...overrides,
  }
}

function detail(overrides: Partial<AdminSeriesDetail> = {}): AdminSeriesDetail {
  return {
    id: 's1',
    name: '详情名',
    slug: 'detail-slug',
    intro: '详情简介',
    visible: false,
    sortOrder: 10,
    postIds: [],
    chapters: [],
    ...overrides,
  }
}

function postItem(overrides: Partial<AdminPostItem> = {}): AdminPostItem {
  return {
    id: 'p1',
    title: '文章',
    slug: 'post',
    state: 'PUBLISHED',
    featured: false,
    publishedAt: '2026-01-01T00:00:00',
    updatedAt: '2026-01-01T00:00:00',
    ...overrides,
  }
}

function pageOf<T>(list: T[], overrides: Partial<PageResult<T>> = {}): PageResult<T> {
  return { list, page: 1, size: 10, total: list.length, ...overrides }
}

function emptyPosts<T>(): PageResult<T> {
  return { list: [], page: 1, size: 5, total: 0 }
}

async function mountView(path = '/admin/series') {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/admin/series', name: 'admin-series', component: Stub }],
  })
  activeRouter = router
  await router.push(path)
  await router.isReady()
  wrapper = mount(AdminSeriesView, {
    attachTo: document.body,
    global: { plugins: [ElementPlus, router] },
  })
  await flushPromises()
  return wrapper
}

function isDialogOpen() {
  if (!wrapper) return false
  const overlay = wrapper.find('.el-overlay')
  if (!overlay.exists()) return false
  return !(overlay.attributes('style') ?? '').includes('display: none')
}

function findButton(text: string, scope: VueWrapper = wrapper!) {
  const button = scope.findAll('button').find((item) => item.text().includes(text))
  expect(button, `找不到按钮：${text}`).toBeTruthy()
  return button!
}

function submitButton() {
  const button = wrapper!.find('[data-series-submit]')
  expect(button.exists()).toBe(true)
  return button
}

function findRadio(text: string) {
  const label = wrapper!.findAll('label').find((item) => item.text().trim() === text)
  expect(label, `找不到筛选项：${text}`).toBeTruthy()
  return label!.find('input[type="radio"]')
}

function chapterRows() {
  return wrapper!.findAll('[data-series-chapter]')
}

function chapterTitles() {
  return wrapper!.findAll('[data-chapter-title]').map((item) => item.text())
}

function postItemByTitle(title: string) {
  const item = wrapper!
    .findAll('[data-post-item]')
    .find((node) => node.find('[data-post-title]').text() === title)
  expect(item, `找不到文章：${title}`).toBeTruthy()
  return item!
}

describe('后台专栏管理页', () => {
  beforeEach(() => {
    listSeriesMock.mockReset()
    getSeriesMock.mockReset()
    createSeriesMock.mockReset()
    updateSeriesMock.mockReset()
    listPostsMock.mockReset()
    deletePostMock.mockReset()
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

  it('加载列表显示公开/隐藏标记、可读数/总数和异常高亮', async () => {
    listSeriesMock.mockResolvedValue({
      list: [
        seriesItem({
          id: 's1',
          name: 'Java 并发',
          slug: 'java-concurrency',
          intro: '并发简介',
          visible: true,
          chapterCount: 3,
          readableCount: 2,
        }),
        seriesItem({
          id: 's2',
          name: '隐藏专栏',
          slug: 'hidden',
          intro: '隐藏简介',
          visible: false,
          chapterCount: 0,
          readableCount: 0,
        }),
      ],
      page: 1,
      size: 10,
      total: 12,
    })
    await mountView()

    expect(listSeriesMock).toHaveBeenCalledWith(1, 10)
    expect(wrapper!.find('[data-series-list]').exists()).toBe(true)
    expect(wrapper!.findAll('[data-series-name]').map((item) => item.text())).toEqual(['Java 并发', '隐藏专栏'])
    expect(wrapper!.findAll('[data-series-visibility]').map((item) => item.text())).toEqual(['公开', '隐藏'])
    expect(wrapper!.findAll('[data-series-readable]').map((item) => item.text())).toEqual(['2', '0'])
    expect(wrapper!.findAll('[data-series-total]').map((item) => item.text())).toEqual(['3', '0'])
    expect(wrapper!.findAll('[data-series-warning]').map((item) => item.text())).toEqual([
      '含失效或不可读章节',
      '无可读章节',
    ])
    expect(wrapper!.find('[data-series-total-count]').text()).toContain('12')
    expect(wrapper!.text()).toContain('并发简介')
  })

  it('通过地址栏页码分页并显式显示总数', async () => {
    listSeriesMock.mockResolvedValue({ list: [seriesItem()], page: 1, size: 10, total: 25 })
    const w = await mountView()
    expect(w.find('[data-series-total-count]').text()).toContain('25')

    const pageTwo = w.findAll('.el-pager li').find((node) => node.text() === '2')
    expect(pageTwo, '找不到第 2 页按钮').toBeTruthy()
    await pageTwo!.trigger('click')
    await flushPromises()

    expect(activeRouter!.currentRoute.value.query).toEqual({ page: '2' })
    expect(listSeriesMock).toHaveBeenLastCalledWith(2, 10)
  })

  it('加载失败显示失败状态并可重试', async () => {
    listSeriesMock
      .mockRejectedValueOnce(new ApiError(500, '服务器错误', 500))
      .mockResolvedValueOnce(pageOf([seriesItem({ name: '重试成功专栏' })]))
    await mountView()

    expect(wrapper!.text()).toContain('内容加载失败')
    await findButton('重试').trigger('click')
    await flushPromises()

    expect(listSeriesMock).toHaveBeenCalledTimes(2)
    expect(wrapper!.text()).toContain('重试成功专栏')
  })

  it('空列表显示空状态', async () => {
    listSeriesMock.mockResolvedValue(pageOf([]))
    await mountView()

    expect(wrapper!.text()).toContain('还没有专栏')
  })

  it('新建保存成功关闭弹窗并刷新列表，提交完整字段', async () => {
    listSeriesMock
      .mockResolvedValueOnce(pageOf([]))
      .mockResolvedValueOnce(pageOf([seriesItem({ id: 's1', name: 'Java 并发', slug: 'java-concurrency' })]))
    listPostsMock.mockResolvedValue({
      list: [postItem({ id: 'p1', title: '第一篇', state: 'PUBLISHED' })],
      page: 1,
      size: 5,
      total: 1,
    })
    createSeriesMock.mockResolvedValue({ id: 's1' })
    const successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => undefined as never)
    await mountView()

    await wrapper!.find('[data-series-create]').trigger('click')
    await flushPromises()
    expect(isDialogOpen()).toBe(true)
    expect(wrapper!.find('.el-dialog__title').text()).toBe('新建专栏')
    expect((wrapper!.find('[data-series-slug-input]').element as HTMLInputElement).disabled).toBe(false)

    await wrapper!.find('[data-series-name-input]').setValue('Java 并发')
    await wrapper!.find('[data-series-slug-input]').setValue('java-concurrency')
    await wrapper!.find('[data-series-intro-input]').setValue('按顺序理解并发基础')
    await wrapper!.find('[data-series-sort-input] input').setValue('10')
    await wrapper!.find('[data-post-add]').trigger('click')
    await flushPromises()
    await wrapper!.find('[data-series-visible-input]').trigger('click')
    await flushPromises()
    expect(chapterTitles()).toEqual(['第一篇'])

    await submitButton().trigger('click')
    await flushPromises()

    expect(createSeriesMock).toHaveBeenCalledTimes(1)
    const payload = createSeriesMock.mock.calls[0][0]
    expect(payload).toEqual({
      name: 'Java 并发',
      slug: 'java-concurrency',
      intro: '按顺序理解并发基础',
      visible: true,
      sortOrder: 10,
      postIds: ['p1'],
    })
    expect(Object.keys(payload).sort()).toEqual(['intro', 'name', 'postIds', 'slug', 'sortOrder', 'visible'])
    expect(successSpy).toHaveBeenCalled()
    expect(isDialogOpen()).toBe(false)
    expect(listSeriesMock).toHaveBeenCalledTimes(2)
    expect(wrapper!.text()).toContain('Java 并发')
  })

  it('新建失败保留表单与章节并可重试，展示重复 slug 错误且不重复创建', async () => {
    listSeriesMock
      .mockResolvedValueOnce(pageOf([]))
      .mockResolvedValueOnce(pageOf([seriesItem({ id: 's1', name: 'Java 并发', slug: 'java-concurrency' })]))
    listPostsMock.mockResolvedValue({
      list: [postItem({ id: 'p1', title: '第一篇', state: 'PUBLISHED' })],
      page: 1,
      size: 5,
      total: 1,
    })
    createSeriesMock
      .mockRejectedValueOnce(new ApiError(409, 'slug 已存在', 409))
      .mockResolvedValueOnce({ id: 's1' })
    vi.spyOn(ElMessage, 'success').mockImplementation(() => undefined as never)
    await mountView()

    await wrapper!.find('[data-series-create]').trigger('click')
    await flushPromises()
    await wrapper!.find('[data-series-name-input]').setValue('Java 并发')
    await wrapper!.find('[data-series-slug-input]').setValue('java-concurrency')
    await wrapper!.find('[data-series-intro-input]').setValue('简介')
    await wrapper!.find('[data-post-add]').trigger('click')
    await flushPromises()
    await submitButton().trigger('click')
    await flushPromises()

    expect(createSeriesMock).toHaveBeenCalledTimes(1)
    expect(isDialogOpen()).toBe(true)
    expect(wrapper!.find('[data-series-error]').text()).toContain('slug 已存在')
    expect((wrapper!.find('[data-series-name-input]').element as HTMLInputElement).value).toBe('Java 并发')
    expect((wrapper!.find('[data-series-slug-input]').element as HTMLInputElement).value).toBe('java-concurrency')
    expect((wrapper!.find('[data-series-intro-input]').element as HTMLTextAreaElement).value).toBe('简介')
    expect(chapterTitles()).toEqual(['第一篇'])
    expect(listSeriesMock).toHaveBeenCalledTimes(1)
    expect((submitButton().element as HTMLButtonElement).disabled).toBe(false)

    await submitButton().trigger('click')
    await flushPromises()

    expect(createSeriesMock).toHaveBeenCalledTimes(2)
    expect(createSeriesMock.mock.calls[1][0]).toEqual(createSeriesMock.mock.calls[0][0])
    expect(isDialogOpen()).toBe(false)
    expect(listSeriesMock).toHaveBeenCalledTimes(2)
  })

  it('保存过程中禁用提交按钮，重复点击只请求一次创建', async () => {
    listSeriesMock.mockResolvedValue(pageOf([]))
    listPostsMock.mockResolvedValue(emptyPosts<AdminPostItem>())
    let resolveCreate: (value: { id: string }) => void = () => {}
    createSeriesMock.mockReturnValue(
      new Promise<{ id: string }>((resolve) => {
        resolveCreate = resolve
      }),
    )
    await mountView()

    await wrapper!.find('[data-series-create]').trigger('click')
    await flushPromises()
    await wrapper!.find('[data-series-name-input]').setValue('新专栏')
    await wrapper!.find('[data-series-slug-input]').setValue('new-series')
    await submitButton().trigger('click')
    await flushPromises()

    expect((submitButton().element as HTMLButtonElement).disabled).toBe(true)
    await submitButton().trigger('click')
    expect(createSeriesMock).toHaveBeenCalledTimes(1)

    resolveCreate({ id: 's1' })
    await flushPromises()
    expect(isDialogOpen()).toBe(false)
    expect(listSeriesMock).toHaveBeenCalledTimes(2)
  })

  it('编辑先请求详情并按服务器顺序回填完整章节，slug 禁用且不展示内部 ID', async () => {
    listSeriesMock.mockResolvedValue(
      pageOf([
        seriesItem({
          id: 's1',
          name: '列表摘要名',
          slug: 'list-slug',
          intro: '摘要简介',
          visible: true,
          sortOrder: 1,
          chapterCount: 4,
          readableCount: 2,
        }),
      ]),
    )
    getSeriesMock.mockResolvedValue(
      detail({
        id: 's1',
        name: '详情名',
        slug: 'detail-slug',
        intro: '详情简介',
        visible: false,
        sortOrder: 10,
        postIds: ['p3', 'p1', 'p2', 'p9'],
        chapters: [
          chapter({ id: 'p3', title: '第三章', slug: 'three', state: 'PUBLISHED', readable: true }),
          chapter({ id: 'p1', title: '第一章', slug: 'one', state: 'PUBLISHED_WITH_CHANGES', readable: true }),
          chapter({ id: 'p2', title: '第二章', slug: 'two', state: 'UNPUBLISHED', readable: false }),
          chapter({ id: 'p9', title: '失效旧章', slug: 'old', state: 'MISSING', readable: false }),
        ],
      }),
    )
    listPostsMock.mockResolvedValue(emptyPosts<AdminPostItem>())
    await mountView()

    await wrapper!.find('[data-series-edit]').trigger('click')
    await flushPromises()

    expect(getSeriesMock).toHaveBeenCalledWith('s1')
    expect(isDialogOpen()).toBe(true)
    expect(wrapper!.find('.el-dialog__title').text()).toBe('编辑专栏')
    expect((wrapper!.find('[data-series-name-input]').element as HTMLInputElement).value).toBe('详情名')
    const slugInput = wrapper!.find('[data-series-slug-input]').element as HTMLInputElement
    expect(slugInput.value).toBe('detail-slug')
    expect(slugInput.disabled).toBe(true)
    expect(chapterTitles()).toEqual(['第三章', '第一章', '第二章', '失效旧章'])

    const rows = chapterRows()
    expect(rows[0].text()).toContain('已发布')
    expect(rows[1].text()).toContain('有未发布的修改')
    expect(rows[2].text()).toContain('未发布')
    expect(rows[2].text()).toContain('不可读')
    expect(rows[3].text()).toContain('已失效')
    expect(rows[3].text()).toContain('不可读')
    const removeOld = rows[3].find('[data-chapter-remove]')
    expect((removeOld.element as HTMLButtonElement).disabled).toBe(false)
    expect(wrapper!.text()).not.toContain('p3')
    expect(wrapper!.text()).not.toContain('p9')
  })

  it('编辑详情加载失败时提示并允许重试，不提交摘要或空章节', async () => {
    listSeriesMock.mockResolvedValue(
      pageOf([
        seriesItem({
          id: 's1',
          name: '列表名',
          slug: 'list-slug',
          intro: '摘要',
          visible: true,
          sortOrder: 3,
          chapterCount: 3,
          readableCount: 2,
        }),
      ]),
    )
    getSeriesMock
      .mockRejectedValueOnce(new ApiError(500, '详情读取失败', 500))
      .mockResolvedValueOnce(
        detail({
          id: 's1',
          name: '详情名',
          slug: 'detail-slug',
          intro: '详情简介',
          visible: false,
          sortOrder: 10,
          postIds: ['p2', 'p1'],
          chapters: [
            chapter({ id: 'p2', title: '第二章', slug: 'two', state: 'PUBLISHED', readable: true }),
            chapter({ id: 'p1', title: '第一章', slug: 'one', state: 'PUBLISHED', readable: true }),
          ],
        }),
      )
    listPostsMock.mockResolvedValue(emptyPosts<AdminPostItem>())
    updateSeriesMock.mockResolvedValue(undefined)
    await mountView()

    await wrapper!.find('[data-series-edit]').trigger('click')
    await flushPromises()

    expect(getSeriesMock).toHaveBeenCalledTimes(1)
    expect(wrapper!.find('[data-series-detail-error]').text()).toContain('详情读取失败')
    expect((submitButton().element as HTMLButtonElement).disabled).toBe(true)
    expect(wrapper!.find('[data-series-chapter-list]').exists()).toBe(false)
    await submitButton().trigger('click')
    await flushPromises()
    expect(updateSeriesMock).not.toHaveBeenCalled()
    expect(listSeriesMock).toHaveBeenCalledTimes(1)

    await wrapper!.find('[data-series-detail-retry]').trigger('click')
    await flushPromises()

    expect(getSeriesMock).toHaveBeenCalledTimes(2)
    expect(chapterTitles()).toEqual(['第二章', '第一章'])
    expect((wrapper!.find('[data-series-slug-input]').element as HTMLInputElement).value).toBe('detail-slug')
    expect((wrapper!.find('[data-series-slug-input]').element as HTMLInputElement).disabled).toBe(true)

    await submitButton().trigger('click')
    await flushPromises()
    expect(updateSeriesMock).toHaveBeenCalledWith('s1', expect.objectContaining({ postIds: ['p2', 'p1'] }))
  })

  it('DELETED 章节显示为失效且可保留或移出，不删除文章', async () => {
    listSeriesMock.mockResolvedValue(
      pageOf([
        seriesItem({
          id: 's1',
          name: '详情名',
          slug: 'detail-slug',
          visible: false,
          chapterCount: 2,
          readableCount: 1,
        }),
      ]),
    )
    getSeriesMock.mockResolvedValue(
      detail({
        id: 's1',
        name: '详情名',
        slug: 'detail-slug',
        intro: '详情简介',
        visible: false,
        sortOrder: 10,
        postIds: ['p1', 'p2'],
        chapters: [
          chapter({ id: 'p1', title: '正常章节', slug: 'ok', state: 'PUBLISHED', readable: true }),
          chapter({ id: 'p2', title: '已删章节', slug: 'gone', state: 'DELETED', readable: false }),
        ],
      }),
    )
    listPostsMock.mockResolvedValue(emptyPosts<AdminPostItem>())
    updateSeriesMock.mockResolvedValue(undefined)
    await mountView()

    await wrapper!.find('[data-series-edit]').trigger('click')
    await flushPromises()
    expect(chapterTitles()).toEqual(['正常章节', '已删章节'])
    let deletedRow = chapterRows()[1]
    expect(deletedRow.text()).toContain('已失效')
    expect(deletedRow.text()).toContain('不可读')
    const removeButton = deletedRow.find('[data-chapter-remove]')
    expect((removeButton.element as HTMLButtonElement).disabled).toBe(false)

    // 保留：不操作直接保存仍提交原有序章节
    await submitButton().trigger('click')
    await flushPromises()
    expect(updateSeriesMock).toHaveBeenCalledTimes(1)
    expect(updateSeriesMock.mock.calls[0][1].postIds).toEqual(['p1', 'p2'])
    expect(isDialogOpen()).toBe(false)

    // 移出：再次编辑移出失效章节，只提交剩余章节且不删除文章
    await wrapper!.find('[data-series-edit]').trigger('click')
    await flushPromises()
    deletedRow = chapterRows()[1]
    await deletedRow.find('[data-chapter-remove]').trigger('click')
    await flushPromises()
    expect(chapterTitles()).toEqual(['正常章节'])
    expect(deletePostMock).not.toHaveBeenCalled()

    await submitButton().trigger('click')
    await flushPromises()
    expect(updateSeriesMock).toHaveBeenCalledTimes(2)
    expect(updateSeriesMock.mock.calls[1][1].postIds).toEqual(['p1'])
    expect(deletePostMock).not.toHaveBeenCalled()
  })

  it('隐藏与重新公开使用 postIds:null 保留章节，不提交空数组', async () => {
    const base = seriesItem({
      id: 's1',
      name: 'Java 并发',
      slug: 'java-concurrency',
      intro: '简介',
      visible: true,
      sortOrder: 10,
      chapterCount: 2,
      readableCount: 2,
    })
    listSeriesMock
      .mockResolvedValueOnce(pageOf([base]))
      .mockResolvedValueOnce(pageOf([{ ...base, visible: false }]))
      .mockResolvedValueOnce(pageOf([base]))
    updateSeriesMock.mockResolvedValue(undefined)
    const successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => undefined as never)
    await mountView()

    expect(wrapper!.find('[data-series-visibility]').text()).toBe('公开')
    await wrapper!.find('[data-series-toggle]').trigger('click')
    await flushPromises()

    expect(updateSeriesMock).toHaveBeenCalledTimes(1)
    expect(updateSeriesMock).toHaveBeenNthCalledWith(1, 's1', {
      name: 'Java 并发',
      slug: 'java-concurrency',
      intro: '简介',
      visible: false,
      sortOrder: 10,
      postIds: null,
    })
    expect(updateSeriesMock.mock.calls[0][1].postIds).toBeNull()
    expect(wrapper!.find('[data-series-visibility]').text()).toBe('隐藏')
    expect(wrapper!.find('[data-series-toggle]').text()).toContain('公开')
    expect(listSeriesMock).toHaveBeenCalledTimes(2)

    await wrapper!.find('[data-series-toggle]').trigger('click')
    await flushPromises()

    expect(updateSeriesMock).toHaveBeenCalledTimes(2)
    expect(updateSeriesMock).toHaveBeenNthCalledWith(2, 's1', {
      name: 'Java 并发',
      slug: 'java-concurrency',
      intro: '简介',
      visible: true,
      sortOrder: 10,
      postIds: null,
    })
    expect(wrapper!.find('[data-series-visibility]').text()).toBe('公开')
    expect(listSeriesMock).toHaveBeenCalledTimes(3)
    expect(successSpy).toHaveBeenCalledTimes(2)
    for (const call of updateSeriesMock.mock.calls) {
      expect(Array.isArray(call[1].postIds)).toBe(false)
    }
  })

  it('从文章分页选章支持跨页保留、筛选、重复禁用、排序边界与移出不删除文章', async () => {
    listSeriesMock.mockResolvedValue(pageOf([]))
    const p1 = postItem({ id: 'p1', title: '文章一', slug: 'one', state: 'PUBLISHED' })
    const p2 = postItem({ id: 'p2', title: '文章二', slug: 'two', state: 'UNPUBLISHED' })
    const p3 = postItem({ id: 'p3', title: '文章三', slug: 'three', state: 'PUBLISHED_WITH_CHANGES' })
    const p4 = postItem({ id: 'p4', title: '文章四', slug: 'four', state: 'PUBLISHED' })
    const p5 = postItem({ id: 'p5', title: '文章五', slug: 'five', state: 'UNPUBLISHED' })
    listPostsMock.mockImplementation(async (page, size, state) => {
      if (state === 'UNPUBLISHED') {
        return { list: [p2, p5], page: 1, size, total: 2 }
      }
      if (page === 2) {
        return { list: [p3, p4], page: 2, size, total: 7 }
      }
      return { list: [p1, p2], page: 1, size, total: 7 }
    })
    await mountView()

    await wrapper!.find('[data-series-create]').trigger('click')
    await flushPromises()
    expect(listPostsMock).toHaveBeenLastCalledWith(1, 5, 'ALL')

    await postItemByTitle('文章一').find('[data-post-add]').trigger('click')
    await flushPromises()
    expect(chapterTitles()).toEqual(['文章一'])
    const p1Add = postItemByTitle('文章一').find('[data-post-add]')
    expect((p1Add.element as HTMLButtonElement).disabled).toBe(true)
    expect(p1Add.text()).toBe('已添加')
    await p1Add.trigger('click')
    await flushPromises()
    expect(chapterTitles()).toEqual(['文章一'])

    const pageTwo = wrapper!.findAll('[data-post-picker] .el-pager li').find((node) => node.text() === '2')
    expect(pageTwo, '找不到文章第 2 页按钮').toBeTruthy()
    await pageTwo!.trigger('click')
    await flushPromises()
    expect(listPostsMock).toHaveBeenLastCalledWith(2, 5, 'ALL')
    expect(chapterTitles()).toEqual(['文章一'])
    await postItemByTitle('文章三').find('[data-post-add]').trigger('click')
    await flushPromises()
    expect(chapterTitles()).toEqual(['文章一', '文章三'])

    await findRadio('未发布').setValue(true)
    await flushPromises()
    expect(listPostsMock).toHaveBeenLastCalledWith(1, 5, 'UNPUBLISHED')
    expect(chapterTitles()).toEqual(['文章一', '文章三'])
    await postItemByTitle('文章五').find('[data-post-add]').trigger('click')
    await flushPromises()
    expect(chapterTitles()).toEqual(['文章一', '文章三', '文章五'])

    let rows = chapterRows()
    expect(rows.length).toBe(3)
    expect((rows[0].find('[data-chapter-up]').element as HTMLButtonElement).disabled).toBe(true)
    expect((rows[2].find('[data-chapter-down]').element as HTMLButtonElement).disabled).toBe(true)

    await rows[0].find('[data-chapter-down]').trigger('click')
    await flushPromises()
    expect(chapterTitles()).toEqual(['文章三', '文章一', '文章五'])

    rows = chapterRows()
    await rows[2].find('[data-chapter-up]').trigger('click')
    await flushPromises()
    expect(chapterTitles()).toEqual(['文章三', '文章五', '文章一'])

    rows = chapterRows()
    await rows[1].find('[data-chapter-remove]').trigger('click')
    await flushPromises()
    expect(chapterTitles()).toEqual(['文章三', '文章一'])
    expect(deletePostMock).not.toHaveBeenCalled()
  })

  it('保存提交完整有序 postIds，网络失败保留顺序与内容并可重试', async () => {
    listSeriesMock
      .mockResolvedValueOnce(
        pageOf([seriesItem({ id: 's1', name: '列表名', slug: 'list-slug', visible: false, chapterCount: 3, readableCount: 2 })]),
      )
      .mockResolvedValueOnce(
        pageOf([seriesItem({ id: 's1', name: '详情名', slug: 'detail-slug', visible: false, chapterCount: 3, readableCount: 2 })]),
      )
    getSeriesMock.mockResolvedValue(
      detail({
        id: 's1',
        name: '详情名',
        slug: 'detail-slug',
        intro: '详情简介',
        visible: false,
        sortOrder: 10,
        postIds: ['p3', 'p1', 'p2'],
        chapters: [
          chapter({ id: 'p3', title: '文章三', slug: 'three', state: 'PUBLISHED', readable: true }),
          chapter({ id: 'p1', title: '文章一', slug: 'one', state: 'PUBLISHED_WITH_CHANGES', readable: true }),
          chapter({ id: 'p2', title: '文章二', slug: 'two', state: 'UNPUBLISHED', readable: false }),
        ],
      }),
    )
    listPostsMock.mockResolvedValue(emptyPosts<AdminPostItem>())
    updateSeriesMock
      .mockRejectedValueOnce(new ApiError(-1, '网络连接失败', 0))
      .mockResolvedValueOnce(undefined)
    const successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => undefined as never)
    await mountView()

    await wrapper!.find('[data-series-edit]').trigger('click')
    await flushPromises()
    expect(getSeriesMock).toHaveBeenCalledTimes(1)
    expect(chapterTitles()).toEqual(['文章三', '文章一', '文章二'])

    let rows = chapterRows()
    await rows[0].find('[data-chapter-down]').trigger('click')
    await flushPromises()
    rows = chapterRows()
    await rows[1].find('[data-chapter-down]').trigger('click')
    await flushPromises()
    expect(chapterTitles()).toEqual(['文章一', '文章二', '文章三'])

    await submitButton().trigger('click')
    await flushPromises()

    expect(updateSeriesMock).toHaveBeenCalledTimes(1)
    expect(updateSeriesMock.mock.calls[0]).toEqual([
      's1',
      {
        name: '详情名',
        slug: 'detail-slug',
        intro: '详情简介',
        visible: false,
        sortOrder: 10,
        postIds: ['p1', 'p2', 'p3'],
      },
    ])
    expect(isDialogOpen()).toBe(true)
    expect(wrapper!.find('[data-series-error]').text()).toContain('网络连接失败')
    expect(chapterTitles()).toEqual(['文章一', '文章二', '文章三'])
    expect((wrapper!.find('[data-series-name-input]').element as HTMLInputElement).value).toBe('详情名')
    expect(listSeriesMock).toHaveBeenCalledTimes(1)
    expect((submitButton().element as HTMLButtonElement).disabled).toBe(false)

    await submitButton().trigger('click')
    await flushPromises()

    expect(updateSeriesMock).toHaveBeenCalledTimes(2)
    expect(updateSeriesMock.mock.calls[1]).toEqual(updateSeriesMock.mock.calls[0])
    expect(successSpy).toHaveBeenCalled()
    expect(isDialogOpen()).toBe(false)
    expect(listSeriesMock).toHaveBeenCalledTimes(2)
  })
})
