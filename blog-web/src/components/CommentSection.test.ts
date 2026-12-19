import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus from 'element-plus'
import { createMemoryHistory, createRouter } from 'vue-router'
import CommentSection from './CommentSection.vue'
import { getComments } from '../api/posts'

vi.mock('../api/posts', () => ({
  getComments: vi.fn(),
  addComment: vi.fn(),
}))

const getCommentsMock = vi.mocked(getComments)
const Stub = { render: () => null }
let wrapper: VueWrapper | null = null

function createTestRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'home', component: Stub },
      { path: '/login', name: 'login', component: Stub },
      { path: '/posts/:slug', name: 'post', component: Stub },
    ],
  })
}

async function mountComments() {
  const pinia = createPinia()
  setActivePinia(pinia)
  const router = createTestRouter()
  await router.push('/posts/test')
  await router.isReady()
  wrapper = mount(CommentSection, {
    props: { postId: 'p1' },
    attachTo: document.body,
    global: { plugins: [ElementPlus, router, pinia] },
  })
  await flushPromises()
  return wrapper
}

describe('文章评论区', () => {
  beforeEach(() => {
    localStorage.clear()
    document.body.innerHTML = ''
    getCommentsMock.mockReset()
  })

  afterEach(() => {
    wrapper?.unmount()
    wrapper = null
    document.body.innerHTML = ''
    localStorage.clear()
    vi.restoreAllMocks()
  })

  it('评论列表显示作者昵称和头像首字', async () => {
    getCommentsMock.mockResolvedValue([
      { id: 'c1', nickname: '昵称甲', content: '好文', createdAt: '2026-12-19T10:00:00' },
    ])

    const w = await mountComments()

    expect(w.text()).toContain('昵称甲')
    expect(w.find('.el-avatar').text()).toBe('昵')
  })

  it('未登录时显示登录提示', async () => {
    getCommentsMock.mockResolvedValue([])

    const w = await mountComments()

    expect(w.text()).toContain('登录后才能发表评论')
    expect(w.text()).toContain('去登录')
  })
})
