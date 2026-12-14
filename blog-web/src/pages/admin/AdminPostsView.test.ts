import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ElementPlus from 'element-plus'
import { createMemoryHistory, createRouter } from 'vue-router'
import AdminPostsView from './AdminPostsView.vue'
import { createPost, deletePost, listPosts } from '../../api/admin'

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

let wrapper: VueWrapper | null = null
let activeRouter: ReturnType<typeof createRouter> | null = null

const Stub = { render: () => null }

async function mountView() {
  listPostsMock.mockResolvedValue({ list: [], page: 1, size: 10, total: 0 })
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/admin/posts', name: 'admin-posts', component: Stub },
      { path: '/admin/posts/new', name: 'admin-post-new', component: Stub },
      { path: '/admin/posts/:id/edit', name: 'admin-post-edit', component: Stub },
    ],
  })
  activeRouter = router
  await router.push('/admin/posts')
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
})
