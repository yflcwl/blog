import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ElementPlus, { ElMessage, ElMessageBox } from 'element-plus'
import AdminTagsView from './AdminTagsView.vue'
import { createTag, deleteTag, listAdminTags, renameTag } from '../../api/adminTags'
import { ApiError } from '../../api/http'

vi.mock('../../api/adminTags', () => ({
  listAdminTags: vi.fn(),
  createTag: vi.fn(),
  renameTag: vi.fn(),
  deleteTag: vi.fn(),
}))

const listAdminTagsMock = vi.mocked(listAdminTags)
const createTagMock = vi.mocked(createTag)
const renameTagMock = vi.mocked(renameTag)
const deleteTagMock = vi.mocked(deleteTag)

let wrapper: VueWrapper | null = null

function mountView() {
  wrapper = mount(AdminTagsView, {
    attachTo: document.body,
    global: { plugins: [ElementPlus] },
  })
  return wrapper
}

function isDialogOpen() {
  const overlay = wrapper!.find('.el-overlay')
  if (!overlay.exists()) return false
  return !(overlay.attributes('style') ?? '').includes('display: none')
}

function submitButton() {
  const button = wrapper!.find('[data-tag-submit]')
  expect(button.exists()).toBe(true)
  return button
}

describe('后台标签管理页', () => {
  beforeEach(() => {
    listAdminTagsMock.mockReset()
    createTagMock.mockReset()
    renameTagMock.mockReset()
    deleteTagMock.mockReset()
    wrapper?.unmount()
    wrapper = null
    document.body.innerHTML = ''
  })

  afterEach(() => {
    vi.restoreAllMocks()
    wrapper?.unmount()
    wrapper = null
  })

  it('加载列表后显示标签名称与文章数量', async () => {
    listAdminTagsMock.mockResolvedValue([
      { id: 't1', name: 'Java', count: 3 },
      { id: 't2', name: '未使用', count: 0 },
    ])
    mountView()
    await flushPromises()

    const text = wrapper!.text()
    expect(text).toContain('Java')
    expect(text).toContain('未使用')
    const counts = wrapper!.findAll('[data-tag-count]').map((item) => item.text())
    expect(counts).toEqual(['3', '0'])
  })

  it('空列表显示空状态', async () => {
    listAdminTagsMock.mockResolvedValue([])
    mountView()
    await flushPromises()

    expect(wrapper!.text()).toContain('还没有标签')
  })

  it('加载失败显示失败状态并可重试', async () => {
    listAdminTagsMock
      .mockRejectedValueOnce(new ApiError(500, '服务器错误', 500))
      .mockResolvedValueOnce([{ id: 't1', name: 'Java', count: 1 }])
    mountView()
    await flushPromises()

    expect(wrapper!.text()).toContain('内容加载失败')
    const retry = wrapper!.findAll('button').find((button) => button.text() === '重试')
    expect(retry).toBeTruthy()

    await retry!.trigger('click')
    await flushPromises()

    expect(listAdminTagsMock).toHaveBeenCalledTimes(2)
    expect(wrapper!.text()).toContain('Java')
  })

  it('弹窗不被 view-enter 的入场动画容器裁剪', async () => {
    listAdminTagsMock.mockResolvedValue([])
    mountView()
    await flushPromises()

    await wrapper!.find('[data-tag-create]').trigger('click')
    await flushPromises()

    expect(wrapper!.find('.view-enter .el-overlay').exists()).toBe(false)
    expect(wrapper!.find('.el-overlay').exists()).toBe(true)
  })

  it('新建标签成功后关闭弹窗、提示并刷新列表', async () => {
    listAdminTagsMock
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ id: 't1', name: 'Java', count: 0 }])
    createTagMock.mockResolvedValue({ id: 't1' })
    const successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => undefined as never)
    mountView()
    await flushPromises()

    await wrapper!.find('[data-tag-create]').trigger('click')
    await flushPromises()
    expect(isDialogOpen()).toBe(true)
    expect(wrapper!.find('.el-dialog__title').text()).toBe('新建标签')

    await wrapper!.find('[data-tag-name-input]').setValue('Java')
    await submitButton().trigger('click')
    await flushPromises()

    expect(createTagMock).toHaveBeenCalledWith('Java')
    expect(successSpy).toHaveBeenCalled()
    expect(isDialogOpen()).toBe(false)
    expect(listAdminTagsMock).toHaveBeenCalledTimes(2)
    expect(wrapper!.text()).toContain('Java')
  })

  it('新建失败时保留弹窗并显示后端错误信息且不刷新', async () => {
    listAdminTagsMock.mockResolvedValue([])
    createTagMock.mockRejectedValue(new ApiError(409, '标签已存在', 409))
    mountView()
    await flushPromises()

    await wrapper!.find('[data-tag-create]').trigger('click')
    await flushPromises()
    await wrapper!.find('[data-tag-name-input]').setValue('Java')
    await submitButton().trigger('click')
    await flushPromises()

    expect(createTagMock).toHaveBeenCalledWith('Java')
    expect(isDialogOpen()).toBe(true)
    expect(wrapper!.text()).toContain('标签已存在')
    expect(listAdminTagsMock).toHaveBeenCalledTimes(1)
    expect((submitButton().element as HTMLButtonElement).disabled).toBe(false)
  })

  it('提交过程中禁用提交按钮，重复点击只请求一次', async () => {
    listAdminTagsMock.mockResolvedValue([])
    let resolveCreate: (value: { id: string }) => void = () => {}
    createTagMock.mockReturnValue(
      new Promise<{ id: string }>((resolve) => {
        resolveCreate = resolve
      }),
    )
    mountView()
    await flushPromises()

    await wrapper!.find('[data-tag-create]').trigger('click')
    await flushPromises()
    await wrapper!.find('[data-tag-name-input]').setValue('Java')
    await submitButton().trigger('click')
    await flushPromises()

    expect((submitButton().element as HTMLButtonElement).disabled).toBe(true)
    await submitButton().trigger('click')
    expect(createTagMock).toHaveBeenCalledTimes(1)

    resolveCreate({ id: 't1' })
    await flushPromises()
    expect(isDialogOpen()).toBe(false)
  })

  it('空名称时提示且不调用接口', async () => {
    listAdminTagsMock.mockResolvedValue([])
    mountView()
    await flushPromises()

    await wrapper!.find('[data-tag-create]').trigger('click')
    await flushPromises()
    await submitButton().trigger('click')
    await flushPromises()

    expect(createTagMock).not.toHaveBeenCalled()
    expect(isDialogOpen()).toBe(true)
    expect(wrapper!.text()).toContain('请输入标签名称')

    await wrapper!.find('[data-tag-name-input]').setValue('   ')
    await submitButton().trigger('click')
    await flushPromises()

    expect(createTagMock).not.toHaveBeenCalled()
    expect(isDialogOpen()).toBe(true)
  })

  it('改名时带入原名称，提交后调用改名接口并刷新', async () => {
    listAdminTagsMock
      .mockResolvedValueOnce([{ id: 't1', name: 'Java', count: 2 }])
      .mockResolvedValueOnce([{ id: 't1', name: 'JavaEE', count: 2 }])
    renameTagMock.mockResolvedValue(undefined)
    const successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => undefined as never)
    mountView()
    await flushPromises()

    await wrapper!.find('[data-tag-edit]').trigger('click')
    await flushPromises()
    expect(isDialogOpen()).toBe(true)
    expect(wrapper!.find('.el-dialog__title').text()).toBe('改名')
    const input = wrapper!.find('[data-tag-name-input]').element as HTMLInputElement
    expect(input.value).toBe('Java')

    await wrapper!.find('[data-tag-name-input]').setValue('JavaEE')
    await submitButton().trigger('click')
    await flushPromises()

    expect(renameTagMock).toHaveBeenCalledWith('t1', 'JavaEE')
    expect(successSpy).toHaveBeenCalled()
    expect(isDialogOpen()).toBe(false)
    expect(listAdminTagsMock).toHaveBeenCalledTimes(2)
    expect(wrapper!.text()).toContain('JavaEE')
  })

  it('删除确认框取消时不调用删除接口', async () => {
    listAdminTagsMock.mockResolvedValue([{ id: 't1', name: 'Java', count: 2 }])
    const confirmSpy = vi.spyOn(ElMessageBox, 'confirm').mockRejectedValue('cancel')
    mountView()
    await flushPromises()

    await wrapper!.find('[data-tag-delete]').trigger('click')
    await flushPromises()

    expect(confirmSpy).toHaveBeenCalledWith(
      '删除后相关文章会移除该标签，文章本身保留。确定删除标签「Java」吗？',
      '删除确认',
      expect.objectContaining({ type: 'warning' }),
    )
    expect(deleteTagMock).not.toHaveBeenCalled()
  })

  it('确认删除后调用删除接口、提示并刷新', async () => {
    listAdminTagsMock
      .mockResolvedValueOnce([{ id: 't1', name: 'Java', count: 2 }])
      .mockResolvedValueOnce([])
    deleteTagMock.mockResolvedValue(undefined)
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
    const successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => undefined as never)
    mountView()
    await flushPromises()

    await wrapper!.find('[data-tag-delete]').trigger('click')
    await flushPromises()

    expect(deleteTagMock).toHaveBeenCalledWith('t1')
    expect(successSpy).toHaveBeenCalled()
    expect(listAdminTagsMock).toHaveBeenCalledTimes(2)
    expect(wrapper!.text()).toContain('还没有标签')
  })

  it('删除失败时显示错误提示', async () => {
    listAdminTagsMock.mockResolvedValue([{ id: 't1', name: 'Java', count: 2 }])
    deleteTagMock.mockRejectedValue(new ApiError(400, '标签删除失败', 400))
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
    const errorSpy = vi.spyOn(ElMessage, 'error').mockImplementation(() => undefined as never)
    mountView()
    await flushPromises()

    await wrapper!.find('[data-tag-delete]').trigger('click')
    await flushPromises()

    expect(deleteTagMock).toHaveBeenCalledWith('t1')
    expect(errorSpy).toHaveBeenCalledWith('标签删除失败')
    expect(listAdminTagsMock).toHaveBeenCalledTimes(1)
  })
})
