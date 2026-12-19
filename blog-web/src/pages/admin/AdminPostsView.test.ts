import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ElementPlus from 'element-plus'
import { createMemoryHistory, createRouter } from 'vue-router'
import AdminPostsView from './AdminPostsView.vue'
import { createPost, deletePost, listPosts, type AdminPostItem } from '../../api/admin'

vi.mock('../../api/admin', () => ({
  createPost: vi.fn(),
  deletePost: vi.fn(),
  listPosts: vi.fn(),
}))
vi.mock('../../components/admin/MarkdownImportDialog.vue', () => ({
  default: { name: 'MarkdownImportDialog', render: () => null },
}))

const createPostMock = vi.mocked(createPost)
const deletePostMock = vi.mocked(deletePost)
const listPostsMock = vi.mocked(listPosts)

type ListResult = Awaited<ReturnType<typeof listPosts>>

let wrapper: VueWrapper | null = null
let activeRouter: ReturnType<typeof createRouter> | null = null

const Stub = { render: () => null }

function item(overrides: Partial<AdminPostItem> = {}): AdminPostItem {
  return {
    id: '1',
    title: '文章',
    slug: 'post',
    state: 'PUBLISHED',
    featured: false,
    publishedAt: '2026-01-01T00:00:00',
    updatedAt: '2026-01-01T00:00:00',
    ...overrides,
  }
}

async function mountView(path = '/admin/posts', result: ListResult = { list: [], page: 1, size: 10, total: 0 }) {
  listPostsMock.mockResolvedValue(result)
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/admin/posts', name: 'admin-posts', component: Stub },
      { path: '/admin/posts/new', name: 'admin-post-new', component: Stub },
      { path: '/admin/posts/:id/edit', name: 'admin-post-edit', component: Stub },
    ],
  })
  activeRouter = router
  await router.push(path)
  await router.isReady()

  wrapper = mount(AdminPostsView, {
    attachTo: document.body,
    global: { plugins: [ElementPlus, router] },
  })
  await flushPromises()
  return wrapper
}

function findButton(w: VueWrapper, text: string) {
  const button = w.findAll('button').find((item) => item.text().includes(text))
  expect(button, `找不到按钮：${text}`).toBeTruthy()
  return button!
}

function findRadio(w: VueWrapper, text: string) {
  const label = w.findAll('label').find((item) => item.text().includes(text))
  expect(label, `找不到筛选项：${text}`).toBeTruthy()
  return label!.find('input[type="radio"]')
}

describe('后台文章列表页', () => {
  beforeEach(() => {
    createPostMock.mockReset()
    deletePostMock.mockReset()
    listPostsMock.mockReset()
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

  it('点击新建文章跳转到新建路由且不调用接口创建文章', async () => {
    const w = await mountView()

    await findButton(w, '新建文章').trigger('click')
    await flushPromises()

    expect(createPostMock).not.toHaveBeenCalled()
    expect(activeRouter!.currentRoute.value.name).toBe('admin-post-new')
    expect(activeRouter!.currentRoute.value.path).toBe('/admin/posts/new')
  })

  it('切换状态回到第 1 页并把筛选传给列表接口', async () => {
    const w = await mountView('/admin/posts?page=2')
    expect(listPostsMock).toHaveBeenLastCalledWith(2, 10, 'ALL')

    await findRadio(w, '未发布').setValue(true)
    await flushPromises()

    expect(activeRouter!.currentRoute.value.query).toEqual({ state: 'UNPUBLISHED' })
    expect(listPostsMock).toHaveBeenLastCalledWith(1, 10, 'UNPUBLISHED')
  })

  it('翻页保留当前状态并按服务端总数分页', async () => {
    const w = await mountView('/admin/posts?state=PUBLISHED&page=1', {
      list: [item({ id: '1', title: '已发布文章' })],
      page: 1,
      size: 10,
      total: 25,
    })
    expect(listPostsMock).toHaveBeenLastCalledWith(1, 10, 'PUBLISHED')

    const pageTwo = w.findAll('.el-pager li').find((node) => node.text() === '2')
    expect(pageTwo, '找不到第 2 页按钮').toBeTruthy()
    await pageTwo!.trigger('click')
    await flushPromises()

    expect(activeRouter!.currentRoute.value.query).toEqual({ state: 'PUBLISHED', page: '2' })
    expect(listPostsMock).toHaveBeenLastCalledWith(2, 10, 'PUBLISHED')
  })

  it('筛选无结果时显示空态', async () => {
    const w = await mountView('/admin/posts?state=UNPUBLISHED')

    expect(listPostsMock).toHaveBeenLastCalledWith(1, 10, 'UNPUBLISHED')
    expect(w.find('.el-empty').exists()).toBe(true)
    expect(w.text()).toContain('还没有文章')
    expect(w.find('.el-pagination').exists()).toBe(false)
  })

  it('直接展示服务端返回的列表，不再在本地按状态过滤', async () => {
    const w = await mountView('/admin/posts?state=PUBLISHED', {
      list: [item({ id: '1', title: '服务端返回的有修改文章', state: 'PUBLISHED_WITH_CHANGES' })],
      page: 1,
      size: 10,
      total: 1,
    })

    expect(listPostsMock).toHaveBeenLastCalledWith(1, 10, 'PUBLISHED')
    expect(w.text()).toContain('服务端返回的有修改文章')
    expect(w.text()).not.toContain('还没有文章')
  })
})
