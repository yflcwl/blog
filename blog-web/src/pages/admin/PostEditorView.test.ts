import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import ElementPlus, { ElMessage, ElMessageBox } from 'element-plus'
import { RouterView, createMemoryHistory, createRouter } from 'vue-router'
import PostEditorView from './PostEditorView.vue'
import BackToTop from '../../components/BackToTop.vue'
import { createPost, deletePost, getDraft, publishPost, saveDraft } from '../../api/admin'
import { listAdminTags } from '../../api/adminTags'
import { uploadImage } from '../../api/upload'

vi.mock('../../api/admin', () => ({
  getDraft: vi.fn(),
  saveDraft: vi.fn(),
  publishPost: vi.fn(),
  createPost: vi.fn(),
  deletePost: vi.fn(),
}))
vi.mock('../../api/adminTags', () => ({ listAdminTags: vi.fn() }))
vi.mock('../../api/upload', () => ({ uploadImage: vi.fn() }))

const getDraftMock = vi.mocked(getDraft)
const saveDraftMock = vi.mocked(saveDraft)
const publishPostMock = vi.mocked(publishPost)
const createPostMock = vi.mocked(createPost)
const deletePostMock = vi.mocked(deletePost)
const listAdminTagsMock = vi.mocked(listAdminTags)
const uploadImageMock = vi.mocked(uploadImage)

let wrapper: VueWrapper | null = null
let activeRouter: ReturnType<typeof createRouter> | null = null

const Stub = { render: () => null }
const RouterViewHost = defineComponent({
  setup() {
    return () => h(RouterView)
  },
})

function createTestRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/admin/posts', name: 'admin-posts', component: Stub },
      { path: '/admin/posts/new', name: 'admin-post-new', component: PostEditorView },
      { path: '/admin/posts/:id/edit', name: 'admin-post-edit', component: PostEditorView },
      { path: '/admin/tags', name: 'admin-tags', component: Stub },
    ],
  })
}

async function mountAt(path: string) {
  const router = createTestRouter()
  activeRouter = router
  await router.push(path)
  await router.isReady()

  const mounted = mount(RouterViewHost, {
    attachTo: document.body,
    global: { plugins: [ElementPlus, router] },
  })
  wrapper = mounted
  await flushPromises()
  return mounted
}

async function mountEditor(contentMd = '前文后文') {
  getDraftMock.mockResolvedValue({
    postId: 'post-1',
    title: '测试标题',
    slug: 'post-1',
    excerpt: '',
    contentMd,
    tags: '',
    featured: false,
    updatedAt: null,
  })
  return mountAt('/admin/posts/post-1/edit')
}

async function mountNewEditor() {
  return mountAt('/admin/posts/new')
}

function contentTextarea(w: VueWrapper) {
  return w.find('.editor-textarea textarea')
}

function contentValue(w: VueWrapper) {
  return (contentTextarea(w).element as HTMLTextAreaElement).value
}

function focusAt(w: VueWrapper, start: number, end = start) {
  const textarea = contentTextarea(w).element as HTMLTextAreaElement
  textarea.focus()
  textarea.setSelectionRange(start, end)
}

function fireFileEvent(target: Element, type: 'paste' | 'drop', files: File[]) {
  const event = new Event(type, { bubbles: true, cancelable: true })
  Object.defineProperty(event, type === 'paste' ? 'clipboardData' : 'dataTransfer', {
    value: type === 'paste' ? { files } : { files, types: ['Files'] },
    configurable: true,
  })
  target.dispatchEvent(event)
  return event
}

function fireDragEvent(target: Element, type: 'dragover' | 'drop', files: File[], types: string[]) {
  const event = new Event(type, { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'dataTransfer', {
    value: { files, types },
    configurable: true,
  })
  target.dispatchEvent(event)
  return event
}

function actionButton(w: VueWrapper, text: string) {
  const button = w.findAll('button').find((item) => item.text() === text)
  expect(button, `找不到按钮：${text}`).toBeTruthy()
  return button!
}

function imageFile(name: string, type = 'image/png') {
  return new File(['image-bytes'], name, { type })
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

describe('文章编辑器图片上传', () => {
  beforeEach(() => {
    getDraftMock.mockReset()
    saveDraftMock.mockReset()
    publishPostMock.mockReset()
    createPostMock.mockReset()
    deletePostMock.mockReset()
    listAdminTagsMock.mockReset()
    uploadImageMock.mockReset()
    listAdminTagsMock.mockResolvedValue([])
    saveDraftMock.mockResolvedValue({} as never)
    publishPostMock.mockResolvedValue(undefined)
    createPostMock.mockResolvedValue({ id: 'new-1' })
    deletePostMock.mockResolvedValue(undefined)
    wrapper?.unmount()
    wrapper = null
    activeRouter = null
    document.body.innerHTML = ''
  })

  afterEach(() => {
    vi.restoreAllMocks()
    wrapper?.unmount()
    wrapper = null
    document.body.innerHTML = ''
  })

  it('粘贴图片时上传并在光标位置插入 Markdown', async () => {
    const url = 'https://example.com/pic.png'
    uploadImageMock.mockResolvedValue({ url })
    const w = await mountEditor('前文后文')
    const textarea = contentTextarea(w)
    expect(textarea.exists()).toBe(true)
    focusAt(w, 2)
    const file = imageFile('pic.png')

    const event = fireFileEvent(textarea.element, 'paste', [file])
    await flushPromises()

    expect(event.defaultPrevented).toBe(true)
    expect(uploadImageMock).toHaveBeenCalledTimes(1)
    expect(uploadImageMock).toHaveBeenCalledWith(file)
    const snippet = `![pic.png](${url})`
    expect(contentValue(w)).toBe(`前文${snippet}后文`)
    const el = contentTextarea(w).element as HTMLTextAreaElement
    expect(el.selectionStart).toBe(2 + snippet.length)
    expect(document.activeElement).toBe(el)
  })

  it('粘贴非图片文件时不上传也不修改正文', async () => {
    const w = await mountEditor('前文后文')
    focusAt(w, 2)
    const file = new File(['hello'], 'note.txt', { type: 'text/plain' })

    const event = fireFileEvent(contentTextarea(w).element, 'paste', [file])
    await flushPromises()

    expect(event.defaultPrevented).toBe(false)
    expect(uploadImageMock).not.toHaveBeenCalled()
    expect(contentValue(w)).toBe('前文后文')
  })

  it('上传失败时提示错误且正文保持不变', async () => {
    uploadImageMock.mockRejectedValue(new Error('上传失败'))
    const errorSpy = vi.spyOn(ElMessage, 'error').mockImplementation(() => undefined as never)
    const w = await mountEditor('正文')
    focusAt(w, 2)

    fireFileEvent(contentTextarea(w).element, 'paste', [imageFile('fail.png')])
    await flushPromises()

    expect(uploadImageMock).toHaveBeenCalledTimes(1)
    expect(contentValue(w)).toBe('正文')
    expect(errorSpy).toHaveBeenCalledWith('上传失败')
  })

  it('拖拽图片到编辑区时上传并插入 Markdown', async () => {
    const url = 'https://example.com/drop.png'
    uploadImageMock.mockResolvedValue({ url })
    const w = await mountEditor('已有正文')
    focusAt(w, 4)
    const file = imageFile('drop.png')

    const event = fireFileEvent(contentTextarea(w).element, 'drop', [file])
    await flushPromises()

    expect(event.defaultPrevented).toBe(true)
    expect(uploadImageMock).toHaveBeenCalledTimes(1)
    expect(uploadImageMock).toHaveBeenCalledWith(file)
    expect(contentValue(w)).toBe(`已有正文![drop.png](${url})`)
  })

  it('点击上传图片按钮触发隐藏文件选择，选择图片后上传并插入', async () => {
    const url = 'https://example.com/button.png'
    uploadImageMock.mockResolvedValue({ url })
    const w = await mountEditor('正文')
    const input = w.find('[data-upload-image-input]')
    expect(input.exists()).toBe(true)
    expect(input.attributes('accept')).toBe('image/*')
    expect(input.attributes('multiple')).toBeDefined()

    const clickSpy = vi.spyOn(input.element as HTMLInputElement, 'click').mockImplementation(() => {})
    await w.find('[data-upload-image-button]').trigger('click')
    expect(clickSpy).toHaveBeenCalledTimes(1)

    const file = imageFile('button.png')
    Object.defineProperty(input.element, 'files', { value: [file], configurable: true })
    await input.trigger('change')
    await flushPromises()

    expect(uploadImageMock).toHaveBeenCalledTimes(1)
    expect(uploadImageMock).toHaveBeenCalledWith(file)
    expect(contentValue(w)).toBe(`正文![button.png](${url})`)
  })

  it('点击上传图片按钮时即使失焦也插入到最近一次光标位置', async () => {
    const url = 'https://example.com/cursor.png'
    uploadImageMock.mockResolvedValue({ url })
    const w = await mountEditor('前文后文')
    const textarea = contentTextarea(w).element as HTMLTextAreaElement
    focusAt(w, 2)
    textarea.blur()
    expect(document.activeElement).not.toBe(textarea)

    const input = w.find('[data-upload-image-input]')
    const clickSpy = vi.spyOn(input.element as HTMLInputElement, 'click').mockImplementation(() => {})
    await w.find('[data-upload-image-button]').trigger('click')
    expect(clickSpy).toHaveBeenCalledTimes(1)

    const file = imageFile('cursor.png')
    Object.defineProperty(input.element, 'files', { value: [file], configurable: true })
    await input.trigger('change')
    await flushPromises()

    const snippet = `![cursor.png](${url})`
    expect(contentValue(w)).toBe(`前文${snippet}后文`)
    expect((contentTextarea(w).element as HTMLTextAreaElement).selectionStart).toBe(2 + snippet.length)
  })

  it('图片上传进行中时禁用保存和发布，完成后恢复', async () => {
    const url = 'https://example.com/pending.png'
    let resolveUpload: (value: { url: string }) => void = () => {}
    uploadImageMock.mockReturnValue(
      new Promise((resolve) => {
        resolveUpload = resolve
      }),
    )
    const w = await mountEditor('正文')
    focusAt(w, 2)

    fireFileEvent(contentTextarea(w).element, 'paste', [imageFile('pending.png')])
    await w.vm.$nextTick()

    const saveButton = actionButton(w, '保存草稿')
    const publishButton = actionButton(w, '发布')
    expect((saveButton.element as HTMLButtonElement).disabled).toBe(true)
    expect((publishButton.element as HTMLButtonElement).disabled).toBe(true)
    await saveButton.trigger('click')
    await publishButton.trigger('click')
    await flushPromises()
    expect(saveDraftMock).not.toHaveBeenCalled()
    expect(publishPostMock).not.toHaveBeenCalled()

    resolveUpload({ url })
    await flushPromises()

    expect((actionButton(w, '保存草稿').element as HTMLButtonElement).disabled).toBe(false)
    expect((actionButton(w, '发布').element as HTMLButtonElement).disabled).toBe(false)
    expect(contentValue(w)).toBe(`正文![pending.png](${url})`)
    await actionButton(w, '保存草稿').trigger('click')
    await flushPromises()
    expect(saveDraftMock).toHaveBeenCalledTimes(1)
  })

  it('图片上传进行中时粘贴/拖入图片提示稍候且不重复上传', async () => {
    const url = 'https://example.com/pending2.png'
    let resolveUpload: (value: { url: string }) => void = () => {}
    uploadImageMock.mockReturnValue(
      new Promise((resolve) => {
        resolveUpload = resolve
      }),
    )
    const warningSpy = vi.spyOn(ElMessage, 'warning').mockImplementation(() => undefined as never)
    const w = await mountEditor('正文')
    focusAt(w, 2)

    fireFileEvent(contentTextarea(w).element, 'paste', [imageFile('first.png')])
    await w.vm.$nextTick()
    const secondPaste = fireFileEvent(contentTextarea(w).element, 'paste', [imageFile('second.png')])
    const secondDrop = fireFileEvent(contentTextarea(w).element, 'drop', [imageFile('third.png')])
    await flushPromises()

    expect(secondPaste.defaultPrevented).toBe(true)
    expect(secondDrop.defaultPrevented).toBe(true)
    expect(warningSpy).toHaveBeenCalledWith('图片正在上传，请稍候')
    expect(uploadImageMock).toHaveBeenCalledTimes(1)

    resolveUpload({ url })
    await flushPromises()
    expect(contentValue(w)).toBe(`正文![first.png](${url})`)
  })

  it('非文件拖拽不阻止默认行为也不触发上传', async () => {
    const w = await mountEditor('正文')
    const target = contentTextarea(w).element

    const over = fireDragEvent(target, 'dragover', [], ['text/plain'])
    const drop = fireDragEvent(target, 'drop', [], ['text/plain'])
    await flushPromises()

    expect(over.defaultPrevented).toBe(false)
    expect(drop.defaultPrevented).toBe(false)
    expect(uploadImageMock).not.toHaveBeenCalled()
    expect(contentValue(w)).toBe('正文')
  })

  it('拖入非图片文件时不触发上传', async () => {
    const w = await mountEditor('正文')
    const target = contentTextarea(w).element
    const textFile = new File(['hello'], 'note.txt', { type: 'text/plain' })

    const over = fireDragEvent(target, 'dragover', [textFile], ['Files'])
    const drop = fireDragEvent(target, 'drop', [textFile], ['Files'])
    await flushPromises()

    expect(over.defaultPrevented).toBe(true)
    expect(drop.defaultPrevented).toBe(true)
    expect(uploadImageMock).not.toHaveBeenCalled()
    expect(contentValue(w)).toBe('正文')
  })

  it('预览模式下禁用上传图片按钮', async () => {
    const w = await mountEditor('正文')
    const button = w.find('[data-upload-image-button]')
    expect(button.exists()).toBe(true)
    expect((button.element as HTMLButtonElement).disabled).toBe(false)

    const radios = w.findAll('input[type="radio"]')
    expect(radios.length).toBeGreaterThanOrEqual(2)
    await radios[1]!.setValue(true)
    await flushPromises()

    const previewButton = w.find('[data-upload-image-button]')
    expect((previewButton.element as HTMLButtonElement).disabled).toBe(true)
  })

  it('编辑和预览模式都有回到顶部按钮', async () => {
    const w = await mountEditor('正文')
    expect(w.findComponent(BackToTop).exists()).toBe(true)

    const radios = w.findAll('input[type="radio"]')
    await radios[1]!.setValue(true)
    await flushPromises()

    expect(w.findComponent(BackToTop).exists()).toBe(true)
  })

  it('没有当前 textarea 选区时追加到正文末尾', async () => {
    const url = 'https://example.com/end.png'
    uploadImageMock.mockResolvedValue({ url })
    const w = await mountEditor('已有正文')
    expect(document.activeElement).not.toBe(contentTextarea(w).element)

    fireFileEvent(contentTextarea(w).element, 'paste', [imageFile('end.png')])
    await flushPromises()

    expect(uploadImageMock).toHaveBeenCalledTimes(1)
    expect(contentValue(w)).toBe(`已有正文![end.png](${url})`)
  })

  it('选区越界时追加到正文末尾', async () => {
    const url = 'https://example.com/out.png'
    uploadImageMock.mockResolvedValue({ url })
    const w = await mountEditor('正文')
    const el = contentTextarea(w).element as HTMLTextAreaElement
    el.focus()
    Object.defineProperty(el, 'selectionStart', { value: 99, configurable: true })
    Object.defineProperty(el, 'selectionEnd', { value: 100, configurable: true })

    fireFileEvent(el, 'paste', [imageFile('out.png')])
    await flushPromises()

    expect(uploadImageMock).toHaveBeenCalledTimes(1)
    expect(contentValue(w)).toBe(`正文![out.png](${url})`)
  })

  it('标签下拉包含计数为 0 的新标签，选择后保存提交该标签名', async () => {
    listAdminTagsMock.mockResolvedValue([
      { id: 't1', name: '已有标签', count: 2 },
      { id: 't9', name: '新标签', count: 0 },
    ])
    const w = await mountEditor()
    expect(listAdminTagsMock).toHaveBeenCalledTimes(1)

    const selectTrigger = w.find('.el-select__wrapper')
    expect(selectTrigger.exists()).toBe(true)
    await selectTrigger.trigger('click')
    await flushPromises()

    const options = Array.from(document.body.querySelectorAll('.el-select-dropdown__item'))
    const optionTexts = options.map((item) => item.textContent?.trim())
    expect(optionTexts).toContain('已有标签')
    expect(optionTexts).toContain('新标签')

    const newTagOption = options.find((item) => item.textContent?.trim() === '新标签') as HTMLElement | undefined
    expect(newTagOption).toBeTruthy()
    newTagOption!.click()
    await flushPromises()

    await actionButton(w, '保存草稿').trigger('click')
    await flushPromises()

    expect(saveDraftMock).toHaveBeenCalledTimes(1)
    expect(saveDraftMock.mock.calls[0]![1]).toMatchObject({ tags: '新标签' })
  })

  it('新建空白文章直接返回不保存不创建也不弹确认', async () => {
    const confirmSpy = vi.spyOn(ElMessageBox, 'confirm')
    const w = await mountNewEditor()
    expect(contentTextarea(w).exists()).toBe(true)
    expect(getDraftMock).not.toHaveBeenCalled()
    expect(createPostMock).not.toHaveBeenCalled()

    await w.find('[data-editor-back]').trigger('click')
    await flushPromises()

    expect(activeRouter!.currentRoute.value.path).toBe('/admin/posts')
    expect(createPostMock).not.toHaveBeenCalled()
    expect(saveDraftMock).not.toHaveBeenCalled()
    expect(deletePostMock).not.toHaveBeenCalled()
    expect(confirmSpy).not.toHaveBeenCalled()
  })

  it('新建已写内容返回选择存草稿时创建文章并保存后返回', async () => {
    const confirmSpy = vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
    const w = await mountNewEditor()
    await contentTextarea(w).setValue('写了内容')

    await w.find('[data-editor-back]').trigger('click')
    await flushPromises()

    expect(confirmSpy).toHaveBeenCalledWith('是否存草稿', '提示', {
      confirmButtonText: '存草稿',
      cancelButtonText: '不保存',
      distinguishCancelAndClose: true,
      type: 'warning',
    })
    expect(createPostMock).toHaveBeenCalledTimes(1)
    expect(createPostMock).toHaveBeenCalledWith('')
    expect(saveDraftMock).toHaveBeenCalledWith('new-1', expect.objectContaining({ contentMd: '写了内容' }))
    expect(activeRouter!.currentRoute.value.path).toBe('/admin/posts')
  })

  it('新建已写内容返回选择不保存时直接返回', async () => {
    const confirmSpy = vi.spyOn(ElMessageBox, 'confirm').mockRejectedValue('cancel')
    const w = await mountNewEditor()
    await contentTextarea(w).setValue('写了内容')

    await w.find('[data-editor-back]').trigger('click')
    await flushPromises()

    expect(confirmSpy).toHaveBeenCalledTimes(1)
    expect(activeRouter!.currentRoute.value.path).toBe('/admin/posts')
    expect(createPostMock).not.toHaveBeenCalled()
    expect(saveDraftMock).not.toHaveBeenCalled()
  })

  it('返回确认关闭弹窗时留在编辑器', async () => {
    const confirmSpy = vi.spyOn(ElMessageBox, 'confirm').mockRejectedValue('close')
    const w = await mountNewEditor()
    await contentTextarea(w).setValue('写了内容')

    await w.find('[data-editor-back]').trigger('click')
    await flushPromises()

    expect(confirmSpy).toHaveBeenCalledTimes(1)
    expect(activeRouter!.currentRoute.value.path).toBe('/admin/posts/new')
    expect(createPostMock).not.toHaveBeenCalled()
    expect(saveDraftMock).not.toHaveBeenCalled()
  })

  it('已有文章未修改返回不弹确认直接返回', async () => {
    const confirmSpy = vi.spyOn(ElMessageBox, 'confirm')
    const w = await mountEditor('前文后文')

    await w.find('[data-editor-back]').trigger('click')
    await flushPromises()

    expect(activeRouter!.currentRoute.value.path).toBe('/admin/posts')
    expect(confirmSpy).not.toHaveBeenCalled()
    expect(saveDraftMock).not.toHaveBeenCalled()
  })

  it('已有文章有修改返回确认后存草稿', async () => {
    const confirmSpy = vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
    const w = await mountEditor('前文后文')
    await contentTextarea(w).setValue('修改后的正文')

    await w.find('[data-editor-back]').trigger('click')
    await flushPromises()

    expect(confirmSpy).toHaveBeenCalledWith('是否存草稿', '提示', {
      confirmButtonText: '存草稿',
      cancelButtonText: '不保存',
      distinguishCancelAndClose: true,
      type: 'warning',
    })
    expect(saveDraftMock).toHaveBeenCalledWith(
      'post-1',
      expect.objectContaining({ contentMd: '修改后的正文' }),
    )
    expect(createPostMock).not.toHaveBeenCalled()
    expect(activeRouter!.currentRoute.value.path).toBe('/admin/posts')
  })

  it('点击发布取消时不保存不发布', async () => {
    const confirmSpy = vi.spyOn(ElMessageBox, 'confirm').mockRejectedValue('cancel')
    const w = await mountEditor('前文后文')
    await contentTextarea(w).setValue('修改后的正文')

    await actionButton(w, '发布').trigger('click')
    await flushPromises()

    expect(confirmSpy).toHaveBeenCalledWith('确定发布这篇文章吗？', '发布确认', {
      confirmButtonText: '发布',
      cancelButtonText: '取消',
      type: 'warning',
    })
    expect(saveDraftMock).not.toHaveBeenCalled()
    expect(publishPostMock).not.toHaveBeenCalled()
    expect(activeRouter!.currentRoute.value.path).toBe('/admin/posts/post-1/edit')
  })

  it('确认发布已有文章保存并发布后返回列表', async () => {
    const confirmSpy = vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
    const successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => undefined as never)
    const w = await mountEditor('前文后文')
    await contentTextarea(w).setValue('准备发布')

    await actionButton(w, '发布').trigger('click')
    await flushPromises()

    expect(confirmSpy).toHaveBeenCalledTimes(1)
    expect(saveDraftMock).toHaveBeenCalledWith('post-1', expect.objectContaining({ contentMd: '准备发布' }))
    expect(publishPostMock).toHaveBeenCalledWith('post-1')
    expect(saveDraftMock.mock.invocationCallOrder[0]!).toBeLessThan(
      publishPostMock.mock.invocationCallOrder[0]!,
    )
    expect(successSpy).toHaveBeenCalledWith('已发布')
    expect(activeRouter!.currentRoute.value.path).toBe('/admin/posts')
  })

  it('确认发布新建文章先创建文章再保存发布', async () => {
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
    const successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => undefined as never)
    const w = await mountNewEditor()
    await contentTextarea(w).setValue('新文章内容')

    await actionButton(w, '发布').trigger('click')
    await flushPromises()

    expect(createPostMock).toHaveBeenCalledWith('')
    expect(saveDraftMock).toHaveBeenCalledWith(
      'new-1',
      expect.objectContaining({ contentMd: '新文章内容' }),
    )
    expect(publishPostMock).toHaveBeenCalledWith('new-1')
    expect(createPostMock.mock.invocationCallOrder[0]!).toBeLessThan(
      saveDraftMock.mock.invocationCallOrder[0]!,
    )
    expect(saveDraftMock.mock.invocationCallOrder[0]!).toBeLessThan(
      publishPostMock.mock.invocationCallOrder[0]!,
    )
    expect(successSpy).toHaveBeenCalledWith('已发布')
    expect(activeRouter!.currentRoute.value.path).toBe('/admin/posts')
  })

  it('新建文章保存草稿后再次保存不会重复创建文章', async () => {
    const w = await mountNewEditor()
    await contentTextarea(w).setValue('第一次保存')

    await actionButton(w, '保存草稿').trigger('click')
    await flushPromises()

    expect(createPostMock).toHaveBeenCalledTimes(1)
    expect(saveDraftMock).toHaveBeenCalledWith(
      'new-1',
      expect.objectContaining({ contentMd: '第一次保存' }),
    )
    expect(activeRouter!.currentRoute.value.path).toBe('/admin/posts/new-1/edit')

    await contentTextarea(w).setValue('第二次保存')
    await actionButton(w, '保存草稿').trigger('click')
    await flushPromises()

    expect(createPostMock).toHaveBeenCalledTimes(1)
    expect(saveDraftMock).toHaveBeenCalledTimes(2)
    expect(saveDraftMock.mock.calls[1]).toEqual([
      'new-1',
      expect.objectContaining({ contentMd: '第二次保存' }),
    ])
  })

  it('新建文章首次保存失败时删除刚创建的文章，重试成功后再同步地址', async () => {
    createPostMock
      .mockResolvedValueOnce({ id: 'new-1' })
      .mockResolvedValueOnce({ id: 'new-2' })
    saveDraftMock
      .mockRejectedValueOnce(new Error('保存失败'))
      .mockResolvedValueOnce({} as never)
    const errorSpy = vi.spyOn(ElMessage, 'error').mockImplementation(() => undefined as never)
    const w = await mountNewEditor()
    await contentTextarea(w).setValue('第一次保存')

    await actionButton(w, '保存草稿').trigger('click')
    await flushPromises()

    expect(createPostMock).toHaveBeenCalledTimes(1)
    expect(saveDraftMock).toHaveBeenCalledWith(
      'new-1',
      expect.objectContaining({ contentMd: '第一次保存' }),
    )
    expect(deletePostMock).toHaveBeenCalledWith('new-1')
    expect(errorSpy).toHaveBeenCalledWith('保存失败')
    expect(activeRouter!.currentRoute.value.path).toBe('/admin/posts/new')

    await actionButton(w, '保存草稿').trigger('click')
    await flushPromises()

    expect(createPostMock).toHaveBeenCalledTimes(2)
    expect(createPostMock).toHaveBeenLastCalledWith('')
    expect(saveDraftMock).toHaveBeenCalledTimes(2)
    expect(saveDraftMock.mock.calls[1]).toEqual([
      'new-2',
      expect.objectContaining({ contentMd: '第一次保存' }),
    ])
    expect(deletePostMock).toHaveBeenCalledTimes(1)
    expect(activeRouter!.currentRoute.value.path).toBe('/admin/posts/new-2/edit')
  })

  it('返回确认存草稿失败时提示错误并留在编辑器', async () => {
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
    const errorSpy = vi.spyOn(ElMessage, 'error').mockImplementation(() => undefined as never)
    saveDraftMock.mockRejectedValue(new Error('保存失败'))
    const w = await mountNewEditor()
    await contentTextarea(w).setValue('写了内容')

    await w.find('[data-editor-back]').trigger('click')
    await flushPromises()

    expect(createPostMock).toHaveBeenCalledTimes(1)
    expect(saveDraftMock).toHaveBeenCalledTimes(1)
    expect(errorSpy).toHaveBeenCalledWith('保存失败')
    expect(activeRouter!.currentRoute.value.path).toBe('/admin/posts/new')
  })

  it('确认发布失败时提示错误并留在编辑器', async () => {
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
    const errorSpy = vi.spyOn(ElMessage, 'error').mockImplementation(() => undefined as never)
    publishPostMock.mockRejectedValue(new Error('发布失败'))
    const w = await mountEditor('前文后文')
    await contentTextarea(w).setValue('准备发布')

    await actionButton(w, '发布').trigger('click')
    await flushPromises()

    expect(saveDraftMock).toHaveBeenCalledWith('post-1', expect.objectContaining({ contentMd: '准备发布' }))
    expect(publishPostMock).toHaveBeenCalledWith('post-1')
    expect(errorSpy).toHaveBeenCalledWith('发布失败')
    expect(activeRouter!.currentRoute.value.path).toBe('/admin/posts/post-1/edit')
  })

  it('发布失败时保留已保存的草稿状态，返回不再提示存草稿', async () => {
    const confirmSpy = vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
    vi.spyOn(ElMessage, 'error').mockImplementation(() => undefined as never)
    publishPostMock.mockRejectedValue(new Error('发布失败'))
    const w = await mountEditor('前文后文')
    await contentTextarea(w).setValue('保存后发布失败')

    await actionButton(w, '发布').trigger('click')
    await flushPromises()

    expect(confirmSpy).toHaveBeenCalledTimes(1)
    expect(activeRouter!.currentRoute.value.path).toBe('/admin/posts/post-1/edit')

    await w.find('[data-editor-back]').trigger('click')
    await flushPromises()

    expect(confirmSpy).toHaveBeenCalledTimes(1)
    expect(activeRouter!.currentRoute.value.path).toBe('/admin/posts')
  })

  it('新建文章发布失败后地址同步为编辑页并保留已保存状态', async () => {
    const confirmSpy = vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
    vi.spyOn(ElMessage, 'error').mockImplementation(() => undefined as never)
    publishPostMock.mockRejectedValue(new Error('发布失败'))
    const w = await mountNewEditor()
    await contentTextarea(w).setValue('新建后发布失败')

    await actionButton(w, '发布').trigger('click')
    await flushPromises()

    expect(createPostMock).toHaveBeenCalledTimes(1)
    expect(saveDraftMock).toHaveBeenCalledWith(
      'new-1',
      expect.objectContaining({ contentMd: '新建后发布失败' }),
    )
    expect(publishPostMock).toHaveBeenCalledWith('new-1')
    expect(activeRouter!.currentRoute.value.path).toBe('/admin/posts/new-1/edit')

    await w.find('[data-editor-back]').trigger('click')
    await flushPromises()

    expect(confirmSpy).toHaveBeenCalledTimes(1)
    expect(activeRouter!.currentRoute.value.path).toBe('/admin/posts')
  })

  it('保存请求进行中继续输入时，只把实际提交的内容标记为已保存', async () => {
    const pending = deferred<never>()
    saveDraftMock.mockReturnValueOnce(pending.promise)
    const confirmSpy = vi.spyOn(ElMessageBox, 'confirm').mockRejectedValue('close')
    const w = await mountEditor('A')

    await actionButton(w, '保存草稿').trigger('click')
    await flushPromises()
    expect(saveDraftMock).toHaveBeenCalledWith('post-1', expect.objectContaining({ contentMd: 'A' }))

    await contentTextarea(w).setValue('B')
    pending.resolve({} as never)
    await flushPromises()
    expect(contentValue(w)).toBe('B')

    await w.find('[data-editor-back]').trigger('click')
    await flushPromises()
    expect(confirmSpy).toHaveBeenCalledTimes(1)

    await actionButton(w, '保存草稿').trigger('click')
    await flushPromises()
    expect(saveDraftMock).toHaveBeenLastCalledWith('post-1', expect.objectContaining({ contentMd: 'B' }))
  })

  it('新建文章首次保存请求进行中继续输入时，提交点击时的内容且不重复创建', async () => {
    const creating = deferred<{ id: string }>()
    createPostMock.mockReturnValueOnce(creating.promise)
    const confirmSpy = vi.spyOn(ElMessageBox, 'confirm').mockRejectedValue('close')
    const w = await mountNewEditor()
    await contentTextarea(w).setValue('A')

    await actionButton(w, '保存草稿').trigger('click')
    await w.vm.$nextTick()
    expect(createPostMock).toHaveBeenCalledTimes(1)

    await contentTextarea(w).setValue('B')
    creating.resolve({ id: 'new-1' })
    await flushPromises()
    expect(saveDraftMock).toHaveBeenCalledWith(
      'new-1',
      expect.objectContaining({ contentMd: 'A' }),
    )
    expect(activeRouter!.currentRoute.value.path).toBe('/admin/posts/new-1/edit')

    await w.find('[data-editor-back]').trigger('click')
    await flushPromises()
    expect(confirmSpy).toHaveBeenCalledTimes(1)

    await actionButton(w, '保存草稿').trigger('click')
    await flushPromises()
    expect(createPostMock).toHaveBeenCalledTimes(1)
    expect(saveDraftMock).toHaveBeenLastCalledWith(
      'new-1',
      expect.objectContaining({ contentMd: 'B' }),
    )
  })

  it('返回确认选择存草稿时若保存期间继续输入则留在编辑器', async () => {
    const pending = deferred<never>()
    saveDraftMock.mockReturnValueOnce(pending.promise)
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
    const warningSpy = vi.spyOn(ElMessage, 'warning').mockImplementation(() => undefined as never)
    const w = await mountEditor('初始内容')
    await contentTextarea(w).setValue('A')

    await w.find('[data-editor-back]').trigger('click')
    await flushPromises()
    expect(saveDraftMock).toHaveBeenCalledWith('post-1', expect.objectContaining({ contentMd: 'A' }))

    await contentTextarea(w).setValue('B')
    pending.resolve({} as never)
    await flushPromises()

    expect(activeRouter!.currentRoute.value.path).toBe('/admin/posts/post-1/edit')
    expect(contentValue(w)).toBe('B')
    expect(warningSpy).toHaveBeenCalledWith('保存期间有新输入尚未保存')
  })

  it('发布过程中继续输入时留在编辑器并提示新输入尚未保存', async () => {
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
    const saving = deferred<never>()
    saveDraftMock.mockReturnValueOnce(saving.promise)
    const warningSpy = vi.spyOn(ElMessage, 'warning').mockImplementation(() => undefined as never)
    const successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => undefined as never)
    const w = await mountNewEditor()
    await contentTextarea(w).setValue('A')

    await actionButton(w, '发布').trigger('click')
    await flushPromises()
    expect(saveDraftMock).toHaveBeenCalledWith('new-1', expect.objectContaining({ contentMd: 'A' }))

    await contentTextarea(w).setValue('B')
    saving.resolve({} as never)
    await flushPromises()

    expect(publishPostMock).toHaveBeenCalledWith('new-1')
    expect(activeRouter!.currentRoute.value.path).toBe('/admin/posts/new-1/edit')
    expect(contentValue(w)).toBe('B')
    expect(warningSpy).toHaveBeenCalledWith('已发布，但发布期间有新输入尚未保存')
    expect(successSpy).not.toHaveBeenCalledWith('已发布')
  })

  it('有未保存内容时通过站内路由离开会确认，选择不保存后离开', async () => {
    const confirmSpy = vi.spyOn(ElMessageBox, 'confirm').mockRejectedValue('cancel')
    const w = await mountNewEditor()
    await contentTextarea(w).setValue('未保存内容')

    await activeRouter!.push('/admin/tags')
    await flushPromises()

    expect(confirmSpy).toHaveBeenCalledWith('是否存草稿', '提示', {
      confirmButtonText: '存草稿',
      cancelButtonText: '不保存',
      distinguishCancelAndClose: true,
      type: 'warning',
    })
    expect(activeRouter!.currentRoute.value.path).toBe('/admin/tags')
    expect(createPostMock).not.toHaveBeenCalled()
    expect(saveDraftMock).not.toHaveBeenCalled()
  })

  it('路由离开选择存草稿时保存后直接到达原目标，不在中途跳编辑地址', async () => {
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
    const w = await mountNewEditor()
    await contentTextarea(w).setValue('要保存的内容')

    await activeRouter!.push('/admin/tags')
    await flushPromises()

    expect(createPostMock).toHaveBeenCalledTimes(1)
    expect(saveDraftMock).toHaveBeenCalledWith(
      'new-1',
      expect.objectContaining({ contentMd: '要保存的内容' }),
    )
    expect(activeRouter!.currentRoute.value.path).toBe('/admin/tags')
  })

  it('浏览器后退时保护未保存内容，选择不保存可回到上一页', async () => {
    const router = createTestRouter()
    activeRouter = router
    await router.push('/admin/posts')
    await router.push('/admin/posts/new')
    await router.isReady()
    const w = mount(RouterViewHost, {
      attachTo: document.body,
      global: { plugins: [ElementPlus, router] },
    })
    wrapper = w
    await flushPromises()
    await contentTextarea(w).setValue('后退前的内容')
    const confirmSpy = vi.spyOn(ElMessageBox, 'confirm').mockRejectedValue('cancel')

    router.back()
    await flushPromises()

    expect(confirmSpy).toHaveBeenCalledTimes(1)
    expect(router.currentRoute.value.path).toBe('/admin/posts')
  })

  it('离开确认未结束时再次导航不会重复弹窗', async () => {
    const pendingConfirm = deferred<never>()
    const confirmSpy = vi.spyOn(ElMessageBox, 'confirm').mockReturnValue(pendingConfirm.promise as never)
    const w = await mountNewEditor()
    await contentTextarea(w).setValue('内容')

    const first = activeRouter!.push('/admin/tags')
    await flushPromises()
    expect(confirmSpy).toHaveBeenCalledTimes(1)

    const second = activeRouter!.push('/admin/posts')
    await flushPromises()
    expect(confirmSpy).toHaveBeenCalledTimes(1)

    pendingConfirm.reject('close')
    await Promise.allSettled([first, second])
    await flushPromises()
    expect(contentValue(w)).toBe('内容')
  })

  it('保存进行中切换路由被阻止且不弹离开确认', async () => {
    const pending = deferred<never>()
    saveDraftMock.mockReturnValueOnce(pending.promise)
    const confirmSpy = vi.spyOn(ElMessageBox, 'confirm')
    const w = await mountEditor('初始内容')
    await contentTextarea(w).setValue('保存中')
    await actionButton(w, '保存草稿').trigger('click')
    await w.vm.$nextTick()

    await activeRouter!.push('/admin/tags')
    await flushPromises()

    expect(activeRouter!.currentRoute.value.path).toBe('/admin/posts/post-1/edit')
    expect(confirmSpy).not.toHaveBeenCalled()
    expect(createPostMock).not.toHaveBeenCalled()
    expect(saveDraftMock).toHaveBeenCalledTimes(1)

    pending.resolve({} as never)
    await flushPromises()
  })

  it('离开确认未结束时再次导航，随后选择存草稿只保存一次并到达最新目标', async () => {
    const pendingConfirm = deferred<never>()
    const confirmSpy = vi.spyOn(ElMessageBox, 'confirm').mockReturnValue(pendingConfirm.promise as never)
    const w = await mountNewEditor()
    await contentTextarea(w).setValue('内容')

    const first = activeRouter!.push('/admin/tags')
    await flushPromises()
    expect(confirmSpy).toHaveBeenCalledTimes(1)

    const second = activeRouter!.push('/admin/posts')
    await flushPromises()
    expect(confirmSpy).toHaveBeenCalledTimes(1)

    pendingConfirm.resolve('confirm' as never)
    await Promise.allSettled([first, second])
    await flushPromises()

    expect(createPostMock).toHaveBeenCalledTimes(1)
    expect(saveDraftMock).toHaveBeenCalledTimes(1)
    expect(saveDraftMock).toHaveBeenCalledWith(
      'new-1',
      expect.objectContaining({ contentMd: '内容' }),
    )
    expect(activeRouter!.currentRoute.value.path).toBe('/admin/posts')
  })

  it('离开存草稿保存进行中再次导航时只保存一次并到达最新目标', async () => {
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
    const pendingSave = deferred<never>()
    saveDraftMock.mockReturnValueOnce(pendingSave.promise)
    const w = await mountNewEditor()
    await contentTextarea(w).setValue('内容')

    const first = activeRouter!.push('/admin/tags')
    await flushPromises()
    expect(saveDraftMock).toHaveBeenCalledTimes(1)

    const second = activeRouter!.push('/admin/posts')
    await flushPromises()
    pendingSave.resolve({} as never)
    await Promise.allSettled([first, second])
    await flushPromises()

    expect(createPostMock).toHaveBeenCalledTimes(1)
    expect(saveDraftMock).toHaveBeenCalledTimes(1)
    expect(activeRouter!.currentRoute.value.path).toBe('/admin/posts')
  })

  it('图片上传进行中切换路由被阻止且不弹离开确认', async () => {
    let resolveUpload: (value: { url: string }) => void = () => {}
    uploadImageMock.mockReturnValue(
      new Promise((resolve) => {
        resolveUpload = resolve
      }),
    )
    const confirmSpy = vi.spyOn(ElMessageBox, 'confirm')
    const w = await mountEditor('正文')
    focusAt(w, 2)
    fireFileEvent(contentTextarea(w).element, 'paste', [imageFile('pending-nav.png')])
    await w.vm.$nextTick()

    await activeRouter!.push('/admin/tags')
    await flushPromises()

    expect(activeRouter!.currentRoute.value.path).toBe('/admin/posts/post-1/edit')
    expect(confirmSpy).not.toHaveBeenCalled()
    expect(saveDraftMock).not.toHaveBeenCalled()

    resolveUpload({ url: 'https://example.com/pending-nav.png' })
    await flushPromises()
  })

  it('新建文章保存后地址替换与保存后再离开都不会重复弹窗', async () => {
    const confirmSpy = vi.spyOn(ElMessageBox, 'confirm')
    const w = await mountNewEditor()
    await contentTextarea(w).setValue('保存一次')

    await actionButton(w, '保存草稿').trigger('click')
    await flushPromises()
    expect(activeRouter!.currentRoute.value.path).toBe('/admin/posts/new-1/edit')
    expect(confirmSpy).not.toHaveBeenCalled()

    await w.find('[data-editor-back]').trigger('click')
    await flushPromises()
    expect(activeRouter!.currentRoute.value.path).toBe('/admin/posts')
    expect(confirmSpy).not.toHaveBeenCalled()
  })

  it('新建文章离开存草稿期间继续输入时留在编辑器并把地址同步为编辑页', async () => {
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
    const pending = deferred<never>()
    saveDraftMock.mockReturnValueOnce(pending.promise)
    const w = await mountNewEditor()
    await contentTextarea(w).setValue('A')

    const navigation = activeRouter!.push('/admin/tags')
    await flushPromises()
    expect(saveDraftMock).toHaveBeenCalledWith('new-1', expect.objectContaining({ contentMd: 'A' }))
    await contentTextarea(w).setValue('B')
    pending.resolve({} as never)
    await navigation
    await flushPromises()
    await new Promise((resolve) => setTimeout(resolve, 0))
    await flushPromises()

    expect(activeRouter!.currentRoute.value.path).toBe('/admin/posts/new-1/edit')
    expect(contentValue(w)).toBe('B')
  })

  it('有未保存修改时 beforeunload 阻止默认行为，无修改时不阻止', async () => {
    const w = await mountNewEditor()
    const cleanEvent = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(cleanEvent)
    expect(cleanEvent.defaultPrevented).toBe(false)

    await contentTextarea(w).setValue('未保存')
    const dirtyEvent = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(dirtyEvent)
    expect(dirtyEvent.defaultPrevented).toBe(true)
  })
})

describe('草稿自动保存', () => {
  beforeEach(() => {
    getDraftMock.mockReset()
    saveDraftMock.mockReset()
    publishPostMock.mockReset()
    createPostMock.mockReset()
    deletePostMock.mockReset()
    listAdminTagsMock.mockReset()
    uploadImageMock.mockReset()
    listAdminTagsMock.mockResolvedValue([])
    saveDraftMock.mockResolvedValue({} as never)
    publishPostMock.mockResolvedValue(undefined)
    createPostMock.mockResolvedValue({ id: 'new-1' })
    deletePostMock.mockResolvedValue(undefined)
    wrapper?.unmount()
    wrapper = null
    activeRouter = null
    document.body.innerHTML = ''
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  })

  afterEach(() => {
    wrapper?.unmount()
    wrapper = null
    activeRouter = null
    document.body.innerHTML = ''
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  it('无修改不发请求，连续输入只在停止 2 秒后自动保存一次', async () => {
    const successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => undefined as never)
    const w = await mountEditor('初始正文')
    await vi.advanceTimersByTimeAsync(5000)
    await flushPromises()
    expect(saveDraftMock).not.toHaveBeenCalled()

    await contentTextarea(w).setValue('A')
    await vi.advanceTimersByTimeAsync(1000)
    await contentTextarea(w).setValue('AB')
    await vi.advanceTimersByTimeAsync(1000)
    await contentTextarea(w).setValue('ABC')
    await vi.advanceTimersByTimeAsync(1999)
    await flushPromises()
    expect(saveDraftMock).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(1)
    await flushPromises()

    expect(saveDraftMock).toHaveBeenCalledTimes(1)
    expect(saveDraftMock).toHaveBeenCalledWith('post-1', {
      title: '测试标题',
      slug: 'post-1',
      excerpt: '',
      contentMd: 'ABC',
      tags: '',
      featured: false,
    })
    expect(successSpy).not.toHaveBeenCalled()
  })

  it('修改后改回已保存内容会取消自动保存计时器', async () => {
    const w = await mountEditor('初始正文')
    await contentTextarea(w).setValue('临时修改')
    await vi.advanceTimersByTimeAsync(1500)
    await contentTextarea(w).setValue('初始正文')
    await vi.advanceTimersByTimeAsync(5000)
    await flushPromises()
    expect(saveDraftMock).not.toHaveBeenCalled()
  })

  it('新建空白页等待不发请求，首次手动保存创建一次后才启用自动保存', async () => {
    const w = await mountNewEditor()
    await contentTextarea(w).setValue('新文章')
    await vi.advanceTimersByTimeAsync(10000)
    await flushPromises()
    expect(createPostMock).not.toHaveBeenCalled()
    expect(saveDraftMock).not.toHaveBeenCalled()

    await actionButton(w, '保存草稿').trigger('click')
    await flushPromises()
    expect(createPostMock).toHaveBeenCalledTimes(1)
    expect(saveDraftMock).toHaveBeenCalledTimes(1)
    expect(saveDraftMock).toHaveBeenCalledWith('new-1', expect.objectContaining({ contentMd: '新文章' }))
    expect(activeRouter!.currentRoute.value.path).toBe('/admin/posts/new-1/edit')

    await contentTextarea(w).setValue('自动保存的新内容')
    await vi.advanceTimersByTimeAsync(1999)
    await flushPromises()
    expect(saveDraftMock).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1)
    await flushPromises()
    expect(createPostMock).toHaveBeenCalledTimes(1)
    expect(saveDraftMock).toHaveBeenCalledTimes(2)
    expect(saveDraftMock).toHaveBeenLastCalledWith(
      'new-1',
      expect.objectContaining({ contentMd: '自动保存的新内容' }),
    )
  })

  it('自动保存在途时继续编辑只确认提交快照，完成后自动保存新内容', async () => {
    const pending = deferred<never>()
    saveDraftMock.mockReturnValueOnce(pending.promise)
    const successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => undefined as never)
    const w = await mountEditor('初始')
    await contentTextarea(w).setValue('A')
    await vi.advanceTimersByTimeAsync(2000)
    await flushPromises()
    expect(saveDraftMock).toHaveBeenCalledTimes(1)
    expect(saveDraftMock).toHaveBeenCalledWith('post-1', expect.objectContaining({ contentMd: 'A' }))

    await contentTextarea(w).setValue('B')
    await vi.advanceTimersByTimeAsync(1000)
    pending.resolve({} as never)
    await flushPromises()

    expect(saveDraftMock).toHaveBeenCalledTimes(1)
    expect(contentValue(w)).toBe('B')
    expect(successSpy).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(1999)
    await flushPromises()
    expect(saveDraftMock).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1)
    await flushPromises()
    expect(saveDraftMock).toHaveBeenCalledTimes(2)
    expect(saveDraftMock).toHaveBeenLastCalledWith('post-1', expect.objectContaining({ contentMd: 'B' }))
    expect(createPostMock).not.toHaveBeenCalled()
  })

  it('手动保存在自动保存计时器触发前抢先执行，只发一次手动请求', async () => {
    const successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => undefined as never)
    const w = await mountEditor('初始')
    await contentTextarea(w).setValue('手动保存内容')
    await vi.advanceTimersByTimeAsync(1500)
    await actionButton(w, '保存草稿').trigger('click')
    await flushPromises()
    expect(saveDraftMock).toHaveBeenCalledTimes(1)
    expect(saveDraftMock).toHaveBeenCalledWith('post-1', expect.objectContaining({ contentMd: '手动保存内容' }))
    expect(successSpy).toHaveBeenCalledWith('已保存草稿')
    await vi.advanceTimersByTimeAsync(5000)
    await flushPromises()
    expect(saveDraftMock).toHaveBeenCalledTimes(1)
  })

  it('自动保存在途时点击手动保存会等待完成并提交最新内容', async () => {
    const pending = deferred<never>()
    saveDraftMock.mockReturnValueOnce(pending.promise)
    const successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => undefined as never)
    const w = await mountEditor('初始')
    await contentTextarea(w).setValue('A')
    await vi.advanceTimersByTimeAsync(2000)
    await flushPromises()
    expect(saveDraftMock).toHaveBeenCalledTimes(1)

    await contentTextarea(w).setValue('B')
    await actionButton(w, '保存草稿').trigger('click')
    await flushPromises()
    expect(saveDraftMock).toHaveBeenCalledTimes(1)

    pending.resolve({} as never)
    await flushPromises()
    expect(saveDraftMock).toHaveBeenCalledTimes(2)
    expect(saveDraftMock).toHaveBeenNthCalledWith(1, 'post-1', expect.objectContaining({ contentMd: 'A' }))
    expect(saveDraftMock).toHaveBeenNthCalledWith(2, 'post-1', expect.objectContaining({ contentMd: 'B' }))
    expect(successSpy).toHaveBeenCalledTimes(1)
    expect(successSpy).toHaveBeenCalledWith('已保存草稿')
  })

  it('发布前等待在途自动保存，保存最新内容后再发布', async () => {
    const pending = deferred<never>()
    saveDraftMock.mockReturnValueOnce(pending.promise)
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
    const w = await mountEditor('初始')
    await contentTextarea(w).setValue('A')
    await vi.advanceTimersByTimeAsync(2000)
    await flushPromises()
    expect(saveDraftMock).toHaveBeenCalledTimes(1)

    await contentTextarea(w).setValue('B')
    await actionButton(w, '发布').trigger('click')
    await flushPromises()
    expect(saveDraftMock).toHaveBeenCalledTimes(1)
    expect(publishPostMock).not.toHaveBeenCalled()

    pending.resolve({} as never)
    await flushPromises()
    expect(saveDraftMock).toHaveBeenCalledTimes(2)
    expect(saveDraftMock).toHaveBeenLastCalledWith('post-1', expect.objectContaining({ contentMd: 'B' }))
    expect(publishPostMock).toHaveBeenCalledWith('post-1')
    expect(saveDraftMock.mock.invocationCallOrder[1]!).toBeLessThan(
      publishPostMock.mock.invocationCallOrder[0]!,
    )
    expect(activeRouter!.currentRoute.value.path).toBe('/admin/posts')
  })

  it('图片上传期间延后自动保存，上传结束并停止输入后保存插入图片的正文', async () => {
    let resolveUpload: (value: { url: string }) => void = () => {}
    uploadImageMock.mockReturnValue(
      new Promise((resolve) => {
        resolveUpload = resolve
      }),
    )
    const w = await mountEditor('正文')
    await contentTextarea(w).setValue('修改正文')
    await vi.advanceTimersByTimeAsync(1000)
    focusAt(w, 4)
    fireFileEvent(contentTextarea(w).element, 'paste', [imageFile('auto.png')])
    await w.vm.$nextTick()
    await vi.advanceTimersByTimeAsync(5000)
    await flushPromises()
    expect(saveDraftMock).not.toHaveBeenCalled()
    expect(uploadImageMock).toHaveBeenCalledTimes(1)

    resolveUpload({ url: 'https://example.com/auto.png' })
    await flushPromises()
    await vi.advanceTimersByTimeAsync(1999)
    await flushPromises()
    expect(saveDraftMock).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    await flushPromises()
    expect(saveDraftMock).toHaveBeenCalledTimes(1)
    expect(saveDraftMock).toHaveBeenCalledWith(
      'post-1',
      expect.objectContaining({
        contentMd: '修改正文![auto.png](https://example.com/auto.png)',
      }),
    )
  })

  it('自动保存失败保留正文并显示重试入口，不无限重试，重试成功后清除失败状态', async () => {
    saveDraftMock.mockRejectedValueOnce(new Error('网络失败'))
    const errorSpy = vi.spyOn(ElMessage, 'error').mockImplementation(() => undefined as never)
    const w = await mountEditor('初始')
    await contentTextarea(w).setValue('失败内容')
    await vi.advanceTimersByTimeAsync(2000)
    await flushPromises()

    expect(saveDraftMock).toHaveBeenCalledTimes(1)
    expect(contentValue(w)).toBe('失败内容')
    expect(w.find('[data-auto-save-failed]').exists()).toBe(true)
    expect(w.find('[data-auto-save-failed]').text()).toContain('自动保存失败')
    const retryButton = w.find('[data-auto-save-retry]')
    expect(retryButton.exists()).toBe(true)
    expect(retryButton.text()).toBe('重试')
    expect(errorSpy).not.toHaveBeenCalled()
    const failedUnload = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(failedUnload)
    expect(failedUnload.defaultPrevented).toBe(true)

    await vi.advanceTimersByTimeAsync(10000)
    await flushPromises()
    expect(saveDraftMock).toHaveBeenCalledTimes(1)

    await retryButton.trigger('click')
    await flushPromises()
    expect(saveDraftMock).toHaveBeenCalledTimes(2)
    expect(saveDraftMock).toHaveBeenLastCalledWith('post-1', expect.objectContaining({ contentMd: '失败内容' }))
    expect(w.find('[data-auto-save-failed]').exists()).toBe(false)
    expect(w.find('[data-auto-save-retry]').exists()).toBe(false)
    const savedUnload = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(savedUnload)
    expect(savedUnload.defaultPrevented).toBe(false)
  })

  it('自动保存失败后再次编辑，停止输入 2 秒后重新尝试', async () => {
    saveDraftMock.mockRejectedValueOnce(new Error('网络失败'))
    const w = await mountEditor('初始')
    await contentTextarea(w).setValue('第一次')
    await vi.advanceTimersByTimeAsync(2000)
    await flushPromises()
    expect(w.find('[data-auto-save-failed]').exists()).toBe(true)

    await contentTextarea(w).setValue('第二次')
    await vi.advanceTimersByTimeAsync(1999)
    await flushPromises()
    expect(saveDraftMock).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1)
    await flushPromises()
    expect(saveDraftMock).toHaveBeenCalledTimes(2)
    expect(saveDraftMock).toHaveBeenLastCalledWith('post-1', expect.objectContaining({ contentMd: '第二次' }))
    expect(w.find('[data-auto-save-failed]').exists()).toBe(false)
  })

  it('手动保存失败时提示错误、保留内容且不会自动重试', async () => {
    saveDraftMock.mockRejectedValueOnce(new Error('保存失败'))
    const errorSpy = vi.spyOn(ElMessage, 'error').mockImplementation(() => undefined as never)
    const successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => undefined as never)
    const w = await mountEditor('初始')
    await contentTextarea(w).setValue('手动保存失败')
    await actionButton(w, '保存草稿').trigger('click')
    await flushPromises()
    expect(saveDraftMock).toHaveBeenCalledTimes(1)
    expect(errorSpy).toHaveBeenCalledWith('保存失败')
    expect(contentValue(w)).toBe('手动保存失败')
    expect(successSpy).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(10000)
    await flushPromises()
    expect(saveDraftMock).toHaveBeenCalledTimes(1)
  })

  it('发布前保存失败时提示错误且不调用发布接口', async () => {
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
    saveDraftMock.mockRejectedValueOnce(new Error('保存失败'))
    const errorSpy = vi.spyOn(ElMessage, 'error').mockImplementation(() => undefined as never)
    const w = await mountEditor('初始')
    await contentTextarea(w).setValue('准备发布')
    await actionButton(w, '发布').trigger('click')
    await flushPromises()
    expect(saveDraftMock).toHaveBeenCalledWith('post-1', expect.objectContaining({ contentMd: '准备发布' }))
    expect(publishPostMock).not.toHaveBeenCalled()
    expect(errorSpy).toHaveBeenCalledWith('保存失败')
    expect(activeRouter!.currentRoute.value.path).toBe('/admin/posts/post-1/edit')
    expect(contentValue(w)).toBe('准备发布')
    await vi.advanceTimersByTimeAsync(10000)
    await flushPromises()
    expect(saveDraftMock).toHaveBeenCalledTimes(1)
  })

  it('离开存草稿时等待在途自动保存并保存最新内容', async () => {
    const pending = deferred<never>()
    saveDraftMock.mockReturnValueOnce(pending.promise)
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
    const w = await mountEditor('初始')
    await contentTextarea(w).setValue('A')
    await vi.advanceTimersByTimeAsync(2000)
    await flushPromises()
    expect(saveDraftMock).toHaveBeenCalledTimes(1)
    expect(saveDraftMock).toHaveBeenCalledWith('post-1', expect.objectContaining({ contentMd: 'A' }))

    await contentTextarea(w).setValue('B')
    const navigation = activeRouter!.push('/admin/posts')
    await flushPromises()
    expect(saveDraftMock).toHaveBeenCalledTimes(1)

    pending.resolve({} as never)
    await flushPromises()
    await navigation
    await flushPromises()

    expect(saveDraftMock).toHaveBeenCalledTimes(2)
    expect(saveDraftMock).toHaveBeenNthCalledWith(1, 'post-1', expect.objectContaining({ contentMd: 'A' }))
    expect(saveDraftMock).toHaveBeenNthCalledWith(2, 'post-1', expect.objectContaining({ contentMd: 'B' }))
    expect(activeRouter!.currentRoute.value.path).toBe('/admin/posts')
  })

  it('离开存草稿时若在途自动保存已覆盖最新内容则直接离开', async () => {
    const pending = deferred<never>()
    saveDraftMock.mockReturnValueOnce(pending.promise)
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
    const w = await mountEditor('初始')
    await contentTextarea(w).setValue('A')
    await vi.advanceTimersByTimeAsync(2000)
    await flushPromises()
    expect(saveDraftMock).toHaveBeenCalledTimes(1)

    const navigation = activeRouter!.push('/admin/posts')
    await flushPromises()
    pending.resolve({} as never)
    await flushPromises()
    await navigation
    await flushPromises()

    expect(saveDraftMock).toHaveBeenCalledTimes(1)
    expect(activeRouter!.currentRoute.value.path).toBe('/admin/posts')
  })

  it('离开确认选择不保存后，在途请求完成不再补发请求也不伪造取消', async () => {
    const pending = deferred<never>()
    saveDraftMock.mockReturnValueOnce(pending.promise)
    vi.spyOn(ElMessageBox, 'confirm').mockRejectedValue('cancel')
    const successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => undefined as never)
    const errorSpy = vi.spyOn(ElMessage, 'error').mockImplementation(() => undefined as never)
    const warningSpy = vi.spyOn(ElMessage, 'warning').mockImplementation(() => undefined as never)
    const w = await mountEditor('初始')
    await contentTextarea(w).setValue('A')
    await vi.advanceTimersByTimeAsync(2000)
    await flushPromises()
    expect(saveDraftMock).toHaveBeenCalledTimes(1)

    await activeRouter!.push('/admin/posts')
    await flushPromises()
    expect(activeRouter!.currentRoute.value.path).toBe('/admin/posts')

    pending.resolve({} as never)
    await flushPromises()
    await vi.advanceTimersByTimeAsync(10000)
    await flushPromises()

    expect(saveDraftMock).toHaveBeenCalledTimes(1)
    expect(deletePostMock).not.toHaveBeenCalled()
    expect(createPostMock).not.toHaveBeenCalled()
    expect(successSpy).not.toHaveBeenCalled()
    expect(errorSpy).not.toHaveBeenCalled()
    expect(warningSpy).not.toHaveBeenCalled()
  })

  it('离开确认选择不保存时取消待执行自动保存计时器', async () => {
    vi.spyOn(ElMessageBox, 'confirm').mockRejectedValue('cancel')
    const w = await mountEditor('初始')
    await contentTextarea(w).setValue('未保存')
    await vi.advanceTimersByTimeAsync(1000)
    await activeRouter!.push('/admin/posts')
    await flushPromises()
    expect(activeRouter!.currentRoute.value.path).toBe('/admin/posts')
    await vi.advanceTimersByTimeAsync(10000)
    await flushPromises()
    expect(saveDraftMock).not.toHaveBeenCalled()
  })

  it('卸载后清理自动保存计时器，推进时间不再发请求', async () => {
    const w = await mountEditor('初始')
    await contentTextarea(w).setValue('未保存')
    await vi.advanceTimersByTimeAsync(1000)
    w.unmount()
    wrapper = null
    await vi.advanceTimersByTimeAsync(10000)
    await flushPromises()
    expect(saveDraftMock).not.toHaveBeenCalled()
  })

  it('卸载后在途请求完成不弹提示、不再调度自动保存', async () => {
    const pending = deferred<never>()
    saveDraftMock.mockReturnValueOnce(pending.promise)
    const successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => undefined as never)
    const errorSpy = vi.spyOn(ElMessage, 'error').mockImplementation(() => undefined as never)
    const warningSpy = vi.spyOn(ElMessage, 'warning').mockImplementation(() => undefined as never)
    const w = await mountEditor('初始')
    await contentTextarea(w).setValue('A')
    await vi.advanceTimersByTimeAsync(2000)
    expect(saveDraftMock).toHaveBeenCalledTimes(1)
    w.unmount()
    wrapper = null
    pending.resolve({} as never)
    await flushPromises()
    await vi.advanceTimersByTimeAsync(10000)
    await flushPromises()
    expect(saveDraftMock).toHaveBeenCalledTimes(1)
    expect(deletePostMock).not.toHaveBeenCalled()
    expect(successSpy).not.toHaveBeenCalled()
    expect(errorSpy).not.toHaveBeenCalled()
    expect(warningSpy).not.toHaveBeenCalled()
  })

  it('卸载后在途自动保存失败不弹提示、不显示重试且不再调度', async () => {
    const pending = deferred<never>()
    saveDraftMock.mockReturnValueOnce(pending.promise)
    const successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => undefined as never)
    const errorSpy = vi.spyOn(ElMessage, 'error').mockImplementation(() => undefined as never)
    const warningSpy = vi.spyOn(ElMessage, 'warning').mockImplementation(() => undefined as never)
    const w = await mountEditor('初始')
    await contentTextarea(w).setValue('A')
    await vi.advanceTimersByTimeAsync(2000)
    expect(saveDraftMock).toHaveBeenCalledTimes(1)
    w.unmount()
    wrapper = null
    pending.reject(new Error('网络失败'))
    await flushPromises()
    await vi.advanceTimersByTimeAsync(10000)
    await flushPromises()
    expect(saveDraftMock).toHaveBeenCalledTimes(1)
    expect(deletePostMock).not.toHaveBeenCalled()
    expect(successSpy).not.toHaveBeenCalled()
    expect(errorSpy).not.toHaveBeenCalled()
    expect(warningSpy).not.toHaveBeenCalled()
    expect(document.body.querySelector('[data-auto-save-failed]')).toBeNull()
  })

  it('卸载时清理新建文章离开后待触发的路由同步定时器', async () => {
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
    vi.spyOn(ElMessage, 'warning').mockImplementation(() => undefined as never)
    const pendingSave = deferred<never>()
    saveDraftMock.mockReturnValueOnce(pendingSave.promise)
    const w = await mountNewEditor()
    await contentTextarea(w).setValue('A')

    const navigation = activeRouter!.push('/admin/tags')
    await flushPromises()
    expect(saveDraftMock).toHaveBeenCalledWith('new-1', expect.objectContaining({ contentMd: 'A' }))
    await contentTextarea(w).setValue('B')
    pendingSave.resolve({} as never)
    await flushPromises()
    await navigation.catch(() => {})
    await flushPromises()
    expect(activeRouter!.currentRoute.value.path).toBe('/admin/posts/new')
    const replaceSpy = vi.spyOn(activeRouter!, 'replace')

    w.unmount()
    wrapper = null
    await vi.advanceTimersByTimeAsync(10000)
    await flushPromises()
    expect(replaceSpy).not.toHaveBeenCalled()
    expect(createPostMock).toHaveBeenCalledTimes(1)
    expect(saveDraftMock).toHaveBeenCalledTimes(1)
    expect(document.body.querySelector('[data-auto-save-failed]')).toBeNull()
  })

  it('自动保存在途且无新编辑时点击手动保存，等待完成且不重复提交或重复提示', async () => {
    const pending = deferred<never>()
    saveDraftMock.mockReturnValueOnce(pending.promise)
    const successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => undefined as never)
    const w = await mountEditor('初始')
    await contentTextarea(w).setValue('A')
    await vi.advanceTimersByTimeAsync(2000)
    await flushPromises()
    expect(saveDraftMock).toHaveBeenCalledTimes(1)

    await actionButton(w, '保存草稿').trigger('click')
    await flushPromises()
    expect(saveDraftMock).toHaveBeenCalledTimes(1)
    expect(successSpy).not.toHaveBeenCalled()

    pending.resolve({} as never)
    await flushPromises()
    expect(saveDraftMock).toHaveBeenCalledTimes(1)
    expect(successSpy).toHaveBeenCalledTimes(1)
    expect(successSpy).toHaveBeenCalledWith('已保存草稿')

    await vi.advanceTimersByTimeAsync(5000)
    await flushPromises()
    expect(saveDraftMock).toHaveBeenCalledTimes(1)
  })

  it('自动保存在途且无新编辑时点击发布，等待完成且不重复保存并只提示已发布', async () => {
    const pending = deferred<never>()
    saveDraftMock.mockReturnValueOnce(pending.promise)
    const confirmSpy = vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
    const successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => undefined as never)
    const w = await mountEditor('初始')
    await contentTextarea(w).setValue('A')
    await vi.advanceTimersByTimeAsync(2000)
    await flushPromises()
    expect(saveDraftMock).toHaveBeenCalledTimes(1)

    await actionButton(w, '发布').trigger('click')
    await flushPromises()
    expect(confirmSpy).toHaveBeenCalledTimes(1)
    expect(saveDraftMock).toHaveBeenCalledTimes(1)
    expect(publishPostMock).not.toHaveBeenCalled()

    pending.resolve({} as never)
    await flushPromises()
    expect(saveDraftMock).toHaveBeenCalledTimes(1)
    expect(publishPostMock).toHaveBeenCalledTimes(1)
    expect(publishPostMock).toHaveBeenCalledWith('post-1')
    expect(successSpy).toHaveBeenCalledTimes(1)
    expect(successSpy).toHaveBeenCalledWith('已发布')
    expect(activeRouter!.currentRoute.value.path).toBe('/admin/posts')
  })

  it('自动保存在途时改回已保存内容后离开，会等待在途写入并重新确认是否存草稿', async () => {
    const pending = deferred<never>()
    saveDraftMock.mockReturnValueOnce(pending.promise)
    const confirmSpy = vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
    const warningSpy = vi.spyOn(ElMessage, 'warning').mockImplementation(() => undefined as never)
    const w = await mountEditor('S')
    await contentTextarea(w).setValue('A')
    await vi.advanceTimersByTimeAsync(2000)
    await flushPromises()
    expect(saveDraftMock).toHaveBeenCalledTimes(1)
    expect(saveDraftMock).toHaveBeenCalledWith('post-1', expect.objectContaining({ contentMd: 'A' }))

    await contentTextarea(w).setValue('S')
    await flushPromises()
    const navigation = activeRouter!.push('/admin/tags')
    await flushPromises()
    expect(confirmSpy).not.toHaveBeenCalled()
    expect(activeRouter!.currentRoute.value.path).toBe('/admin/posts/post-1/edit')

    await vi.advanceTimersByTimeAsync(5000)
    await flushPromises()
    expect(saveDraftMock).toHaveBeenCalledTimes(1)
    expect(confirmSpy).not.toHaveBeenCalled()

    pending.resolve({} as never)
    await flushPromises()
    expect(confirmSpy).toHaveBeenCalledTimes(1)
    expect(confirmSpy).toHaveBeenCalledWith('是否存草稿', '提示', {
      confirmButtonText: '存草稿',
      cancelButtonText: '不保存',
      distinguishCancelAndClose: true,
      type: 'warning',
    })
    expect(saveDraftMock).toHaveBeenCalledTimes(2)
    expect(saveDraftMock).toHaveBeenLastCalledWith('post-1', expect.objectContaining({ contentMd: 'S' }))
    await navigation
    await flushPromises()
    expect(activeRouter!.currentRoute.value.path).toBe('/admin/tags')
    expect(warningSpy).not.toHaveBeenCalled()
    expect(deletePostMock).not.toHaveBeenCalled()
  })

  it('自动保存在途改回原内容后离开选择不保存可离开，已发出的请求不被伪造撤销', async () => {
    const pending = deferred<never>()
    saveDraftMock.mockReturnValueOnce(pending.promise)
    const confirmSpy = vi.spyOn(ElMessageBox, 'confirm').mockRejectedValue('cancel')
    const successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => undefined as never)
    const errorSpy = vi.spyOn(ElMessage, 'error').mockImplementation(() => undefined as never)
    const warningSpy = vi.spyOn(ElMessage, 'warning').mockImplementation(() => undefined as never)
    const w = await mountEditor('S')
    await contentTextarea(w).setValue('A')
    await vi.advanceTimersByTimeAsync(2000)
    await flushPromises()
    expect(saveDraftMock).toHaveBeenCalledTimes(1)

    await contentTextarea(w).setValue('S')
    await w.find('[data-editor-back]').trigger('click')
    await flushPromises()
    expect(confirmSpy).not.toHaveBeenCalled()
    expect(activeRouter!.currentRoute.value.path).toBe('/admin/posts/post-1/edit')

    pending.resolve({} as never)
    await flushPromises()
    expect(confirmSpy).toHaveBeenCalledTimes(1)
    expect(activeRouter!.currentRoute.value.path).toBe('/admin/posts')
    expect(saveDraftMock).toHaveBeenCalledTimes(1)
    expect(deletePostMock).not.toHaveBeenCalled()
    expect(createPostMock).not.toHaveBeenCalled()
    expect(successSpy).not.toHaveBeenCalled()
    expect(errorSpy).not.toHaveBeenCalled()
    expect(warningSpy).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(10000)
    await flushPromises()
    expect(saveDraftMock).toHaveBeenCalledTimes(1)
  })

  it('自动保存在途改回原内容后离开，在途保存失败且当前仍干净时直接放行', async () => {
    const pending = deferred<never>()
    saveDraftMock.mockReturnValueOnce(pending.promise)
    const confirmSpy = vi.spyOn(ElMessageBox, 'confirm')
    const errorSpy = vi.spyOn(ElMessage, 'error').mockImplementation(() => undefined as never)
    const w = await mountEditor('S')
    await contentTextarea(w).setValue('A')
    await vi.advanceTimersByTimeAsync(2000)
    await flushPromises()
    await contentTextarea(w).setValue('S')

    const navigation = activeRouter!.push('/admin/tags')
    await flushPromises()
    expect(confirmSpy).not.toHaveBeenCalled()
    pending.reject(new Error('网络失败'))
    await flushPromises()
    await navigation
    await flushPromises()

    expect(confirmSpy).not.toHaveBeenCalled()
    expect(activeRouter!.currentRoute.value.path).toBe('/admin/tags')
    expect(saveDraftMock).toHaveBeenCalledTimes(1)
    expect(deletePostMock).not.toHaveBeenCalled()
    expect(errorSpy).not.toHaveBeenCalled()
  })

  it('自动保存在途改回原内容后并发离开共享等待与确认决策', async () => {
    const pendingA = deferred<never>()
    saveDraftMock.mockReturnValueOnce(pendingA.promise)
    const pendingConfirm = deferred<never>()
    const confirmSpy = vi.spyOn(ElMessageBox, 'confirm').mockReturnValue(pendingConfirm.promise as never)
    const w = await mountEditor('S')
    await contentTextarea(w).setValue('A')
    await vi.advanceTimersByTimeAsync(2000)
    await flushPromises()
    await contentTextarea(w).setValue('S')

    const first = activeRouter!.push('/admin/tags')
    await flushPromises()
    const second = activeRouter!.push('/admin/posts')
    await flushPromises()
    expect(confirmSpy).not.toHaveBeenCalled()

    pendingA.resolve({} as never)
    await flushPromises()
    expect(confirmSpy).toHaveBeenCalledTimes(1)
    expect(saveDraftMock).toHaveBeenCalledTimes(1)

    pendingConfirm.resolve('confirm' as never)
    await Promise.allSettled([first, second])
    await flushPromises()

    expect(saveDraftMock).toHaveBeenCalledTimes(2)
    expect(saveDraftMock).toHaveBeenLastCalledWith('post-1', expect.objectContaining({ contentMd: 'S' }))
    expect(activeRouter!.currentRoute.value.path).toBe('/admin/posts')
  })
})
