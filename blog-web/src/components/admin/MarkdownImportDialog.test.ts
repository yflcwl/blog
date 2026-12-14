import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ElementPlus from 'element-plus'
import MarkdownImportDialog from './MarkdownImportDialog.vue'
import { createPost, deletePost, saveDraft, type DraftResponse } from '../../api/admin'
import { uploadImage } from '../../api/upload'

vi.mock('../../api/admin', () => ({
  createPost: vi.fn(),
  saveDraft: vi.fn(),
  deletePost: vi.fn(),
}))
vi.mock('../../api/upload', () => ({ uploadImage: vi.fn() }))

const createPostMock = vi.mocked(createPost)
const saveDraftMock = vi.mocked(saveDraft)
const deletePostMock = vi.mocked(deletePost)
const uploadImageMock = vi.mocked(uploadImage)

let wrapper: ReturnType<typeof mount> | null = null

function mountDialog() {
  wrapper = mount(MarkdownImportDialog, {
    attachTo: document.body,
    props: {
      modelValue: true,
      'onUpdate:modelValue': (value: boolean) => {
        void wrapper!.setProps({ modelValue: value })
      },
    },
    global: { plugins: [ElementPlus] },
  })
  return wrapper
}

function isDialogOpen() {
  const overlay = wrapper!.find('.el-overlay')
  if (!overlay.exists()) return false
  return !(overlay.attributes('style') ?? '').includes('display: none')
}

async function chooseFiles(selector: string, files: File[]) {
  // el-dialog 挂载后下一拍才渲染内容
  await flushPromises()
  const input = wrapper!.find(selector)
  expect(input.exists()).toBe(true)
  Object.defineProperty(input.element, 'files', {
    value: files,
    configurable: true,
  })
  await input.trigger('change')
  await flushPromises()
}

function confirmButton() {
  return wrapper!.find('[data-import-confirm]')
}

function mdFile(content: string, name = 'sample.md') {
  return new File([content], name, { type: 'text/markdown' })
}

function imageFile(name: string) {
  return new File(['image-bytes'], name, { type: 'image/png' })
}

function fireDrop(target: Element, files: File[]) {
  const event = new Event('drop', { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'dataTransfer', {
    value: { files, types: ['Files'] },
    configurable: true,
  })
  target.dispatchEvent(event)
  return event
}

function deferredTextFile(content: string, name: string) {
  let resolveText: (value: string) => void = () => {}
  const file = mdFile(content, name)
  Object.defineProperty(file, 'text', {
    value: () =>
      new Promise<string>((resolve) => {
        resolveText = resolve
      }),
    configurable: true,
  })
  return { file, resolve: (value: string) => resolveText(value) }
}

describe('Markdown 导入弹窗', () => {
  beforeEach(() => {
    createPostMock.mockReset()
    saveDraftMock.mockReset()
    deletePostMock.mockReset()
    uploadImageMock.mockReset()
    saveDraftMock.mockResolvedValue({} as DraftResponse)
    deletePostMock.mockResolvedValue(undefined)
    wrapper?.unmount()
    wrapper = null
    document.body.innerHTML = ''
  })

  afterEach(() => {
    wrapper?.unmount()
    wrapper = null
  })

  it('未选择文件时显示拖拽提示与选择入口', async () => {
    mountDialog()
    await flushPromises()

    const dropArea = wrapper!.find('[data-import-md-drop]')
    expect(dropArea.exists()).toBe(true)
    expect(dropArea.text()).toContain('把 Markdown 文档拖到这里上传/选择上传')
    expect(dropArea.text()).toContain('选择 Markdown 文件')
    expect(wrapper!.find('[data-import-md-clear]').exists()).toBe(false)
  })

  it('无本地图片时直接导入并关闭弹窗', async () => {
    createPostMock.mockResolvedValue({ id: 'post-1' })
    mountDialog()

    await chooseFiles('[data-import-md-input]', [mdFile('# 标题\n\n正文')])
    await confirmButton().trigger('click')
    await flushPromises()

    expect(createPostMock).toHaveBeenCalledWith('')
    expect(saveDraftMock).toHaveBeenCalledWith('post-1', {
      title: '标题',
      slug: '',
      excerpt: '',
      contentMd: '正文',
      tags: '',
      featured: false,
    })
    expect(wrapper!.emitted('imported')).toEqual([['post-1']])
    expect(wrapper!.emitted('update:modelValue')).toEqual([[false]])
    expect(isDialogOpen()).toBe(false)
  })

  it('未匹配本地图片时禁用确认，选择图片后上传并替换地址', async () => {
    const url = 'https://oss.example.com/blog/2026/12/pic.png'
    createPostMock.mockResolvedValue({ id: 'post-2' })
    uploadImageMock.mockResolvedValue({ url })
    mountDialog()

    const md = String.raw`# 带图

![图](C:\Users\h\AppData\Roaming\Typora\typora-user-images\pic.png)`
    await chooseFiles('[data-import-md-input]', [mdFile(md)])
    expect(wrapper!.text()).toContain('pic.png')
    expect((confirmButton().element as HTMLButtonElement).disabled).toBe(true)

    const pic = imageFile('pic.png')
    await chooseFiles('[data-import-image-input]', [pic])
    expect((confirmButton().element as HTMLButtonElement).disabled).toBe(false)

    await confirmButton().trigger('click')
    await flushPromises()

    expect(uploadImageMock).toHaveBeenCalledTimes(1)
    expect(uploadImageMock).toHaveBeenCalledWith(pic)
    expect(createPostMock).toHaveBeenCalledWith('')
    expect(saveDraftMock).toHaveBeenCalledWith(
      'post-2',
      expect.objectContaining({
        title: '带图',
        contentMd: `![图](${url})`,
      }),
    )
    expect(wrapper!.emitted('imported')).toEqual([['post-2']])
  })

  it('同一图片被引用多次只上传一次并替换所有引用', async () => {
    const url = 'https://oss.example.com/blog/2026/12/shared.png'
    createPostMock.mockResolvedValue({ id: 'post-3' })
    uploadImageMock.mockResolvedValue({ url })
    mountDialog()

    const md = String.raw`# 两处引用

![一](C:\a\pic.png)

![二](D:\b\PIC.PNG)`
    await chooseFiles('[data-import-md-input]', [mdFile(md)])
    const pic = imageFile('pic.png')
    await chooseFiles('[data-import-image-input]', [pic])
    await confirmButton().trigger('click')
    await flushPromises()

    expect(uploadImageMock).toHaveBeenCalledTimes(1)
    expect(uploadImageMock).toHaveBeenCalledWith(pic)
    const draft = saveDraftMock.mock.calls[0]![1]
    expect(draft.contentMd).toContain(`![一](${url})`)
    expect(draft.contentMd).toContain(`![二](${url})`)
    expect(wrapper!.emitted('imported')).toEqual([['post-3']])
  })

  it('上传失败时显示错误且不创建文章，重试成功后创建', async () => {
    const url = 'https://oss.example.com/blog/2026/12/pic.png'
    createPostMock.mockResolvedValue({ id: 'post-4' })
    uploadImageMock
      .mockRejectedValueOnce(new Error('上传失败'))
      .mockResolvedValueOnce({ url })
    mountDialog()

    const md = String.raw`# 重试

![图](C:\img\pic.png)`
    await chooseFiles('[data-import-md-input]', [mdFile(md)])
    await chooseFiles('[data-import-image-input]', [imageFile('pic.png')])

    await confirmButton().trigger('click')
    await flushPromises()

    expect(uploadImageMock).toHaveBeenCalledTimes(1)
    expect(createPostMock).not.toHaveBeenCalled()
    expect(wrapper!.text()).toContain('上传失败')
    expect(isDialogOpen()).toBe(true)
    expect((confirmButton().element as HTMLButtonElement).disabled).toBe(false)

    await confirmButton().trigger('click')
    await flushPromises()

    expect(uploadImageMock).toHaveBeenCalledTimes(2)
    expect(createPostMock).toHaveBeenCalledWith('')
    const draft = saveDraftMock.mock.calls[0]![1]
    expect(draft.contentMd).toContain(`![图](${url})`)
    expect(wrapper!.emitted('imported')).toEqual([['post-4']])
  })

  it('保存草稿失败时删除已创建的文章并显示错误', async () => {
    createPostMock.mockResolvedValue({ id: 'p1' })
    saveDraftMock.mockRejectedValue(new Error('保存失败'))
    mountDialog()

    await chooseFiles('[data-import-md-input]', [mdFile('# 标题\n\n正文')])
    await confirmButton().trigger('click')
    await flushPromises()

    expect(createPostMock).toHaveBeenCalledWith('')
    expect(deletePostMock).toHaveBeenCalledWith('p1')
    expect(wrapper!.emitted('imported')).toBeUndefined()
    expect(wrapper!.text()).toContain('保存失败')
    expect(isDialogOpen()).toBe(true)
  })

  it('可手动为某一行指定图片文件', async () => {
    const url = 'https://oss.example.com/blog/2026/12/replacement.png'
    createPostMock.mockResolvedValue({ id: 'post-5' })
    uploadImageMock.mockResolvedValue({ url })
    mountDialog()

    const md = String.raw`# 手动指定

![图](C:\img\pic.png)`
    await chooseFiles('[data-import-md-input]', [mdFile(md)])
    const autoFile = imageFile('pic.png')
    await chooseFiles('[data-import-image-input]', [autoFile])

    const manualFile = imageFile('replacement.png')
    await chooseFiles('[data-image-row-input="0"]', [manualFile])
    expect(wrapper!.text()).toContain('replacement.png')

    await confirmButton().trigger('click')
    await flushPromises()

    expect(uploadImageMock).toHaveBeenCalledTimes(1)
    expect(uploadImageMock.mock.calls[0]![0]).toBe(manualFile)
    expect(uploadImageMock.mock.calls[0]![0]).not.toBe(autoFile)
    const draft = saveDraftMock.mock.calls[0]![1]
    expect(draft.contentMd).toContain(`![图](${url})`)
    expect(wrapper!.emitted('imported')).toEqual([['post-5']])
  })

  it('全局自动匹配不会覆盖已手动指定的图片', async () => {
    const url = 'https://oss.example.com/blog/2026/12/manual.png'
    createPostMock.mockResolvedValue({ id: 'post-6' })
    uploadImageMock.mockResolvedValue({ url })
    mountDialog()

    const md = String.raw`# 保留手动匹配

![图](C:\img\pic.png)`
    await chooseFiles('[data-import-md-input]', [mdFile(md)])
    const manualFile = imageFile('manual.png')
    await chooseFiles('[data-image-row-input="0"]', [manualFile])
    expect(wrapper!.text()).toContain('manual.png')

    const autoFile = imageFile('pic.png')
    await chooseFiles('[data-import-image-input]', [autoFile])
    expect(wrapper!.text()).toContain('manual.png')
    expect(wrapper!.text()).not.toContain('已匹配 pic.png')
    expect((confirmButton().element as HTMLButtonElement).disabled).toBe(false)

    await confirmButton().trigger('click')
    await flushPromises()

    expect(uploadImageMock).toHaveBeenCalledTimes(1)
    expect(uploadImageMock.mock.calls[0]![0]).toBe(manualFile)
    expect(uploadImageMock.mock.calls[0]![0]).not.toBe(autoFile)
    expect(saveDraftMock.mock.calls[0]![1].contentMd).toContain(`![图](${url})`)
  })

  it('在弹窗任意位置拖入图片都会阻止默认行为并自动匹配', async () => {
    const url = 'https://oss.example.com/blog/2026/12/dropped.png'
    createPostMock.mockResolvedValue({ id: 'post-7' })
    uploadImageMock.mockResolvedValue({ url })
    mountDialog()

    const md = String.raw`# 弹窗拖拽

![图](C:\img\pic.png)`
    await chooseFiles('[data-import-md-input]', [mdFile(md)])

    const dialogBody = wrapper!.find('.el-dialog').element
    const dropEvent = fireDrop(dialogBody, [imageFile('pic.png')])
    await flushPromises()

    expect(dropEvent.defaultPrevented).toBe(true)
    expect(wrapper!.text()).toContain('已匹配 pic.png')
    expect((confirmButton().element as HTMLButtonElement).disabled).toBe(false)

    await confirmButton().trigger('click')
    await flushPromises()

    expect(uploadImageMock).toHaveBeenCalledTimes(1)
    expect(saveDraftMock.mock.calls[0]![1].contentMd).toContain(`![图](${url})`)
  })

  it('旧的 Markdown 读取结果晚返回时不会覆盖新选择', async () => {
    mountDialog()
    const first = deferredTextFile('# 旧标题\n\n旧正文', 'old.md')
    const second = deferredTextFile('# 新标题\n\n新正文', 'new.md')

    await chooseFiles('[data-import-md-input]', [first.file])
    await chooseFiles('[data-import-md-input]', [second.file])
    second.resolve('# 新标题\n\n新正文')
    await flushPromises()
    expect(wrapper!.text()).toContain('新标题')

    first.resolve('# 旧标题\n\n旧正文')
    await flushPromises()
    expect(wrapper!.text()).toContain('新标题')
    expect(wrapper!.text()).toContain('new.md')
    expect(wrapper!.text()).not.toContain('旧标题')
  })

  it('关闭弹窗后忽略仍在读取中的 Markdown 结果', async () => {
    mountDialog()
    const pending = deferredTextFile('# 过期标题\n\n正文', 'stale.md')
    await chooseFiles('[data-import-md-input]', [pending.file])

    await wrapper!.setProps({ modelValue: false })
    await flushPromises()
    pending.resolve('# 过期标题\n\n正文')
    await flushPromises()

    await wrapper!.setProps({ modelValue: true })
    await flushPromises()
    expect(wrapper!.text()).not.toContain('过期标题')
  })

  it('拖入 Markdown 文件到弹窗可直接解析', async () => {
    createPostMock.mockResolvedValue({ id: 'post-drop' })
    mountDialog()
    await flushPromises()

    const dropEvent = fireDrop(wrapper!.find('[data-import-md-drop]').element, [
      mdFile('# 拖入标题\n\n正文', 'drop.md'),
    ])
    await flushPromises()

    expect(dropEvent.defaultPrevented).toBe(true)
    expect(wrapper!.text()).toContain('拖入标题')
    expect(wrapper!.find('[data-import-md-drop]').text()).toContain('drop.md')
    expect(createPostMock).not.toHaveBeenCalled()
    expect((confirmButton().element as HTMLButtonElement).disabled).toBe(false)

    await confirmButton().trigger('click')
    await flushPromises()

    expect(saveDraftMock).toHaveBeenCalledWith(
      'post-drop',
      expect.objectContaining({
        title: '拖入标题',
        contentMd: '正文',
      }),
    )
  })

  it('同时拖入 Markdown 和图片时自动匹配新文档的本地图片', async () => {
    const url = 'https://oss.example.com/blog/2026/12/pic.png'
    createPostMock.mockResolvedValue({ id: 'post-drop-img' })
    uploadImageMock.mockResolvedValue({ url })
    mountDialog()
    await flushPromises()

    const md = String.raw`# 拖入带图

![图](C:\img\pic.png)`
    const pic = imageFile('pic.png')
    fireDrop(wrapper!.find('[data-import-md-drop]').element, [mdFile(md, 'with-image.md'), pic])
    await flushPromises()

    expect(wrapper!.text()).toContain('拖入带图')
    expect(wrapper!.text()).toContain('已匹配 pic.png')
    expect((confirmButton().element as HTMLButtonElement).disabled).toBe(false)
    expect(uploadImageMock).not.toHaveBeenCalled()

    await confirmButton().trigger('click')
    await flushPromises()

    expect(uploadImageMock).toHaveBeenCalledTimes(1)
    expect(uploadImageMock).toHaveBeenCalledWith(pic)
    expect(saveDraftMock).toHaveBeenCalledWith(
      'post-drop-img',
      expect.objectContaining({
        title: '拖入带图',
        contentMd: `![图](${url})`,
      }),
    )
  })

  it('拖入非 Markdown/非图片文件不改变状态也不报错', async () => {
    mountDialog()
    await flushPromises()

    fireDrop(wrapper!.find('[data-import-md-drop]').element, [
      new File(['hello'], 'note.txt', { type: 'text/plain' }),
    ])
    await flushPromises()

    expect(wrapper!.text()).toContain('把 Markdown 文档拖到这里上传/选择上传')
    expect(wrapper!.text()).not.toContain('标题：')
    expect(wrapper!.find('[data-import-image-drop]').exists()).toBe(false)
    expect(wrapper!.find('.el-alert').exists()).toBe(false)
    expect(uploadImageMock).not.toHaveBeenCalled()
    expect(createPostMock).not.toHaveBeenCalled()
    expect(saveDraftMock).not.toHaveBeenCalled()
  })

  it('弹窗遮罩带浅色样式类', async () => {
    mountDialog()
    await flushPromises()

    const overlay = wrapper!.find('.markdown-import-overlay')
    expect(overlay.exists()).toBe(true)
    expect(overlay.classes()).toContain('el-overlay')
  })

  it('上传中晚到的 Markdown 读取结果不会覆盖当前文档', async () => {
    createPostMock.mockResolvedValue({ id: 'post-old' })
    let resolveUpload: (value: { url: string }) => void = () => {}
    uploadImageMock.mockReturnValue(
      new Promise((resolve) => {
        resolveUpload = resolve
      }),
    )
    mountDialog()
    await flushPromises()

    const oldMd = String.raw`# 旧文档

![图](C:\img\pic.png)`
    await chooseFiles('[data-import-md-input]', [mdFile(oldMd, 'old.md')])
    await chooseFiles('[data-import-image-input]', [imageFile('pic.png')])

    const pending = deferredTextFile('# 新文档\n\n新正文', 'new.md')
    fireDrop(wrapper!.find('[data-import-md-drop]').element, [pending.file])

    await confirmButton().trigger('click')
    await flushPromises()
    pending.resolve('# 新文档\n\n新正文')
    await flushPromises()

    expect(wrapper!.text()).toContain('旧文档')
    expect(wrapper!.text()).not.toContain('新文档')
    expect(wrapper!.find('[data-import-md-drop]').text()).toContain('old.md')

    resolveUpload({ url: 'https://oss.example.com/blog/2026/12/old.png' })
    await flushPromises()

    expect(saveDraftMock).toHaveBeenCalledWith(
      'post-old',
      expect.objectContaining({ title: '旧文档' }),
    )
    expect(wrapper!.emitted('imported')).toEqual([['post-old']])
  })

  it('已选 Markdown 后可点击删除清空状态并恢复选择入口', async () => {
    mountDialog()
    await flushPromises()

    const md = String.raw`# 待清除

![图](C:\img\pic.png)`
    fireDrop(wrapper!.find('[data-import-md-drop]').element, [mdFile(md, 'clear-me.md')])
    await flushPromises()
    await chooseFiles('[data-import-image-input]', [imageFile('pic.png')])

    expect(wrapper!.text()).toContain('待清除')
    expect(wrapper!.text()).toContain('已匹配 pic.png')
    const selectedText = wrapper!.find('[data-import-md-drop]').text()
    expect(selectedText).toContain('clear-me.md')
    expect(selectedText).not.toContain('选择 Markdown 文件')
    const clearButton = wrapper!.find('[data-import-md-clear]')
    expect(clearButton.exists()).toBe(true)

    await clearButton.trigger('click')
    await flushPromises()

    const clearedText = wrapper!.find('[data-import-md-drop]').text()
    expect(clearedText).toContain('把 Markdown 文档拖到这里上传/选择上传')
    expect(clearedText).toContain('选择 Markdown 文件')
    expect(wrapper!.text()).not.toContain('待清除')
    expect(wrapper!.text()).not.toContain('clear-me.md')
    expect(wrapper!.find('[data-import-md-clear]').exists()).toBe(false)
    expect(wrapper!.find('[data-import-image-drop]').exists()).toBe(false)
    expect(createPostMock).not.toHaveBeenCalled()

    fireDrop(wrapper!.find('[data-import-md-drop]').element, [mdFile(md, 'clear-me.md')])
    await flushPromises()
    expect(wrapper!.text()).toContain('待清除')
    expect(wrapper!.text()).toContain('未匹配')
    expect(wrapper!.text()).not.toContain('已匹配 pic.png')
    expect((confirmButton().element as HTMLButtonElement).disabled).toBe(true)
  })
})
