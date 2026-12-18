import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus, { ElMessage, ElMessageBox } from 'element-plus'
import { createMemoryHistory, createRouter } from 'vue-router'
import AdminLayout from './AdminLayout.vue'
import PostEditorView from '../pages/admin/PostEditorView.vue'
import { createPost, deletePost, saveDraft } from '../api/admin'
import { listAdminTags } from '../api/adminTags'
import { logout } from '../api/auth'
import { uploadImage } from '../api/upload'

vi.mock('../api/admin', () => ({
  getDraft: vi.fn(),
  saveDraft: vi.fn(),
  publishPost: vi.fn(),
  createPost: vi.fn(),
  deletePost: vi.fn(),
}))
vi.mock('../api/adminTags', () => ({ listAdminTags: vi.fn() }))
vi.mock('../api/upload', () => ({ uploadImage: vi.fn() }))
vi.mock('../api/auth', () => ({
  login: vi.fn(),
  logout: vi.fn(),
}))

const createPostMock = vi.mocked(createPost)
const deletePostMock = vi.mocked(deletePost)
const saveDraftMock = vi.mocked(saveDraft)
const listAdminTagsMock = vi.mocked(listAdminTags)
const logoutMock = vi.mocked(logout)
const uploadImageMock = vi.mocked(uploadImage)

let wrapper: VueWrapper | null = null
let activeRouter: ReturnType<typeof createRouter> | null = null

const Stub = { render: () => null }

function createTestRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/admin/login', name: 'admin-login', component: Stub },
      { path: '/admin/posts', name: 'admin-posts', component: Stub },
      { path: '/admin/tags', name: 'admin-tags', component: Stub },
      { path: '/admin/posts/new', name: 'admin-post-new', component: PostEditorView },
    ],
  })
}

async function mountAdmin(path: string) {
  localStorage.setItem('blog.adminToken', 'admin-token')
  const pinia = createPinia()
  setActivePinia(pinia)
  const router = createTestRouter()
  activeRouter = router
  await router.push(path)
  await router.isReady()

  const mounted = mount(AdminLayout, {
    attachTo: document.body,
    global: { plugins: [ElementPlus, router, pinia] },
  })
  wrapper = mounted
  await flushPromises()
  return mounted
}

function findLink(w: VueWrapper, text: string) {
  const link = w.findAll('a').find((item) => item.text().trim() === text)
  expect(link, `找不到链接：${text}`).toBeTruthy()
  return link!
}

function findButton(w: VueWrapper, text: string) {
  const button = w.findAll('button').find((item) => item.text().trim() === text)
  expect(button, `找不到按钮：${text}`).toBeTruthy()
  return button!
}

function contentTextarea(w: VueWrapper) {
  return w.find('.editor-textarea textarea')
}

function contentValue(w: VueWrapper) {
  return (contentTextarea(w).element as HTMLTextAreaElement).value
}

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

function pasteImage(target: Element, file: File) {
  const event = new Event('paste', { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'clipboardData', {
    value: { files: [file] },
    configurable: true,
  })
  target.dispatchEvent(event)
}

describe('后台布局的未保存保护与退出登录', () => {
  beforeEach(() => {
    localStorage.clear()
    document.body.innerHTML = ''
    createPostMock.mockReset()
    deletePostMock.mockReset()
    saveDraftMock.mockReset()
    listAdminTagsMock.mockReset()
    logoutMock.mockReset()
    uploadImageMock.mockReset()
    listAdminTagsMock.mockResolvedValue([])
    createPostMock.mockResolvedValue({ id: 'new-1' })
    deletePostMock.mockResolvedValue(undefined)
    saveDraftMock.mockResolvedValue({} as never)
    logoutMock.mockResolvedValue(undefined)
    wrapper?.unmount()
    wrapper = null
    activeRouter = null
  })

  afterEach(() => {
    vi.restoreAllMocks()
    wrapper?.unmount()
    wrapper = null
    activeRouter = null
    document.body.innerHTML = ''
    localStorage.clear()
  })

  it('有未保存内容时点击顶部导航会先确认，关闭则留在编辑器', async () => {
    const confirmSpy = vi.spyOn(ElMessageBox, 'confirm').mockRejectedValue('close')
    const w = await mountAdmin('/admin/posts/new')
    await contentTextarea(w).setValue('未保存内容')

    await findLink(w, '标签').trigger('click')
    await flushPromises()

    expect(confirmSpy).toHaveBeenCalledWith('是否存草稿', '提示', {
      confirmButtonText: '存草稿',
      cancelButtonText: '不保存',
      distinguishCancelAndClose: true,
      type: 'warning',
    })
    expect(activeRouter!.currentRoute.value.path).toBe('/admin/posts/new')
    expect(contentValue(w)).toBe('未保存内容')
  })

  it('退出登录关闭时保留登录状态与输入', async () => {
    const confirmSpy = vi.spyOn(ElMessageBox, 'confirm').mockRejectedValue('close')
    const w = await mountAdmin('/admin/posts/new')
    await contentTextarea(w).setValue('未保存内容')

    await findButton(w, '退出登录').trigger('click')
    await flushPromises()

    expect(confirmSpy).toHaveBeenCalledWith('是否存草稿', '提示', {
      confirmButtonText: '存草稿',
      cancelButtonText: '不保存',
      distinguishCancelAndClose: true,
      type: 'warning',
    })
    expect(logoutMock).not.toHaveBeenCalled()
    expect(localStorage.getItem('blog.adminToken')).toBe('admin-token')
    expect(activeRouter!.currentRoute.value.path).toBe('/admin/posts/new')
    expect(contentValue(w)).toBe('未保存内容')
  })

  it('退出登录被放弃时直接退出并跳转登录页', async () => {
    const confirmSpy = vi.spyOn(ElMessageBox, 'confirm').mockRejectedValue('cancel')
    const w = await mountAdmin('/admin/posts/new')
    await contentTextarea(w).setValue('未保存内容')

    await findButton(w, '退出登录').trigger('click')
    await flushPromises()

    expect(confirmSpy).toHaveBeenCalledTimes(1)
    expect(createPostMock).not.toHaveBeenCalled()
    expect(saveDraftMock).not.toHaveBeenCalled()
    expect(logoutMock).toHaveBeenCalledTimes(1)
    expect(localStorage.getItem('blog.adminToken')).toBeNull()
    expect(activeRouter!.currentRoute.value.path).toBe('/admin/login')
  })

  it('退出登录选择存草稿时先带着有效令牌保存成功，再调用退出并跳转登录页', async () => {
    const confirmSpy = vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
    saveDraftMock.mockImplementation(async () => {
      expect(localStorage.getItem('blog.adminToken')).toBe('admin-token')
      return {} as never
    })
    const w = await mountAdmin('/admin/posts/new')
    await contentTextarea(w).setValue('要保存的内容')

    await findButton(w, '退出登录').trigger('click')
    await flushPromises()

    expect(confirmSpy).toHaveBeenCalledTimes(1)
    expect(createPostMock).toHaveBeenCalledTimes(1)
    expect(saveDraftMock).toHaveBeenCalledWith(
      'new-1',
      expect.objectContaining({ contentMd: '要保存的内容' }),
    )
    expect(createPostMock.mock.invocationCallOrder[0]!).toBeLessThan(
      saveDraftMock.mock.invocationCallOrder[0]!,
    )
    expect(saveDraftMock.mock.invocationCallOrder[0]!).toBeLessThan(
      logoutMock.mock.invocationCallOrder[0]!,
    )
    expect(logoutMock).toHaveBeenCalledTimes(1)
    expect(localStorage.getItem('blog.adminToken')).toBeNull()
    expect(activeRouter!.currentRoute.value.path).toBe('/admin/login')
  })

  it('退出登录时保存失败不调用退出接口且保留输入和令牌', async () => {
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
    saveDraftMock.mockRejectedValue(new Error('保存失败'))
    const errorSpy = vi.spyOn(ElMessage, 'error').mockImplementation(() => undefined as never)
    const w = await mountAdmin('/admin/posts/new')
    await contentTextarea(w).setValue('要保存的内容')

    await findButton(w, '退出登录').trigger('click')
    await flushPromises()

    expect(errorSpy).toHaveBeenCalledWith('保存失败')
    expect(logoutMock).not.toHaveBeenCalled()
    expect(localStorage.getItem('blog.adminToken')).toBe('admin-token')
    expect(activeRouter!.currentRoute.value.path).toBe('/admin/posts/new')
    expect(contentValue(w)).toBe('要保存的内容')
  })

  it('非编辑器页面退出登录不弹确认直接退出', async () => {
    const confirmSpy = vi.spyOn(ElMessageBox, 'confirm')
    const w = await mountAdmin('/admin/posts')

    await findButton(w, '退出登录').trigger('click')
    await flushPromises()

    expect(confirmSpy).not.toHaveBeenCalled()
    expect(logoutMock).toHaveBeenCalledTimes(1)
    expect(localStorage.getItem('blog.adminToken')).toBeNull()
    expect(activeRouter!.currentRoute.value.path).toBe('/admin/login')
  })

  it('保存进行中点击退出登录被阻止且不弹确认、不清空令牌', async () => {
    const pendingSave = deferred<never>()
    saveDraftMock.mockReturnValueOnce(pendingSave.promise)
    const confirmSpy = vi.spyOn(ElMessageBox, 'confirm')
    const w = await mountAdmin('/admin/posts/new')
    await contentTextarea(w).setValue('保存中')
    await findButton(w, '保存草稿').trigger('click')
    await flushPromises()
    expect(createPostMock).toHaveBeenCalledTimes(1)
    expect(saveDraftMock).toHaveBeenCalledTimes(1)

    await findButton(w, '退出登录').trigger('click')
    await flushPromises()

    expect(confirmSpy).not.toHaveBeenCalled()
    expect(logoutMock).not.toHaveBeenCalled()
    expect(localStorage.getItem('blog.adminToken')).toBe('admin-token')
    expect(activeRouter!.currentRoute.value.path).toBe('/admin/posts/new')
    expect(createPostMock).toHaveBeenCalledTimes(1)
    expect(saveDraftMock).toHaveBeenCalledTimes(1)
    expect(contentValue(w)).toBe('保存中')

    pendingSave.resolve({} as never)
    await flushPromises()
  })

  it('图片上传进行中点击退出登录被阻止且不弹确认、不清空令牌', async () => {
    let resolveUpload: (value: { url: string }) => void = () => {}
    uploadImageMock.mockReturnValue(
      new Promise((resolve) => {
        resolveUpload = resolve
      }),
    )
    const confirmSpy = vi.spyOn(ElMessageBox, 'confirm')
    const w = await mountAdmin('/admin/posts/new')
    pasteImage(contentTextarea(w).element, new File(['image-bytes'], 'pending.png', { type: 'image/png' }))
    await w.vm.$nextTick()

    await findButton(w, '退出登录').trigger('click')
    await flushPromises()

    expect(confirmSpy).not.toHaveBeenCalled()
    expect(logoutMock).not.toHaveBeenCalled()
    expect(localStorage.getItem('blog.adminToken')).toBe('admin-token')
    expect(activeRouter!.currentRoute.value.path).toBe('/admin/posts/new')

    resolveUpload({ url: 'https://example.com/pending.png' })
    await flushPromises()
    expect(contentValue(w)).toContain('![pending.png](https://example.com/pending.png)')
  })

  it('离开确认未结束时再次点击退出登录不会叠加确认框或提前退出', async () => {
    const pendingConfirm = deferred<never>()
    const confirmSpy = vi.spyOn(ElMessageBox, 'confirm').mockReturnValue(pendingConfirm.promise as never)
    const w = await mountAdmin('/admin/posts/new')
    await contentTextarea(w).setValue('未保存内容')

    const navigation = activeRouter!.push('/admin/tags')
    await flushPromises()
    expect(confirmSpy).toHaveBeenCalledTimes(1)

    await findButton(w, '退出登录').trigger('click')
    await flushPromises()

    expect(confirmSpy).toHaveBeenCalledTimes(1)
    expect(logoutMock).not.toHaveBeenCalled()
    expect(localStorage.getItem('blog.adminToken')).toBe('admin-token')
    expect(activeRouter!.currentRoute.value.path).toBe('/admin/posts/new')

    pendingConfirm.reject('close')
    await Promise.allSettled([navigation])
    await flushPromises()

    expect(logoutMock).not.toHaveBeenCalled()
    expect(localStorage.getItem('blog.adminToken')).toBe('admin-token')
    expect(activeRouter!.currentRoute.value.path).toBe('/admin/posts/new')
    expect(contentValue(w)).toBe('未保存内容')
  })
})
