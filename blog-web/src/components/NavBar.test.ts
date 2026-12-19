import { flushPromises, mount, DOMWrapper, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus, { ElMessage } from 'element-plus'
import { createMemoryHistory, createRouter } from 'vue-router'
import NavBar from './NavBar.vue'
import { useReaderStore } from '../stores/reader'

const Stub = { render: () => null }
let wrapper: VueWrapper | null = null

function createTestRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'home', component: Stub },
      { path: '/archive', name: 'archive', component: Stub },
      { path: '/tags', name: 'tags', component: Stub },
      { path: '/series', name: 'series', component: Stub },
      { path: '/about', name: 'about', component: Stub },
      { path: '/me', name: 'me', component: Stub },
      { path: '/login', name: 'login', component: Stub },
      { path: '/register', name: 'register', component: Stub },
    ],
  })
}

async function mountNav(setup?: (reader: ReturnType<typeof useReaderStore>) => void) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const reader = useReaderStore()
  setup?.(reader)
  const router = createTestRouter()
  await router.push('/')
  await router.isReady()
  wrapper = mount(NavBar, {
    attachTo: document.body,
    global: { plugins: [ElementPlus, router, pinia] },
  })
  await flushPromises()
  return { w: wrapper, reader }
}

function dialogInput() {
  const input = document.body.querySelector('input[placeholder="请输入昵称"]')
  expect(input, '找不到昵称输入框').not.toBeNull()
  return new DOMWrapper(input as HTMLInputElement)
}

function clickSave() {
  const button = [...document.body.querySelectorAll('button')].find(
    (item) => item.textContent?.trim() === '保存',
  )
  expect(button, '找不到保存按钮').toBeTruthy()
  return new DOMWrapper(button as HTMLButtonElement).trigger('click')
}

function isDialogOpen() {
  const overlay = document.body.querySelector('.el-overlay') as HTMLElement | null
  if (!overlay) return false
  return !(overlay.getAttribute('style') ?? '').includes('display: none')
}

describe('顶部导航栏昵称', () => {
  beforeEach(() => {
    localStorage.clear()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  afterEach(() => {
    wrapper?.unmount()
    wrapper = null
    document.body.innerHTML = ''
    localStorage.clear()
    vi.restoreAllMocks()
  })

  it('已登录时显示昵称，不读取旧的 blog.readerUsername', async () => {
    localStorage.setItem('blog.readerUsername', '旧用户名')
    const { w } = await mountNav((reader) => {
      reader.token = 't-1'
      reader.nickname = '当前昵称'
    })

    expect(w.find('[data-nickname-trigger]').text()).toBe('当前昵称')
    expect(w.text()).not.toContain('旧用户名')
  })

  it('点击昵称打开弹窗并保存去除首尾空白的新昵称', async () => {
    const { w, reader } = await mountNav((item) => {
      item.token = 't-1'
      item.nickname = '当前昵称'
    })
    const updateSpy = vi.spyOn(reader, 'updateNickname').mockImplementation(async (nickname: string) => {
      reader.nickname = nickname
    })
    const successSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => undefined as never)

    await w.find('[data-nickname-trigger]').trigger('click')
    await flushPromises()
    expect(isDialogOpen()).toBe(true)

    await dialogInput().setValue('  新昵称  ')
    await clickSave()
    await flushPromises()

    expect(updateSpy).toHaveBeenCalledWith('新昵称')
    expect(successSpy).toHaveBeenCalledWith('昵称已更新')
    expect(w.find('[data-nickname-trigger]').text()).toBe('新昵称')
    expect(isDialogOpen()).toBe(false)
  })

  it('昵称只有空白时不调用修改接口并提示', async () => {
    const { w, reader } = await mountNav((item) => {
      item.token = 't-1'
      item.nickname = '当前昵称'
    })
    const updateSpy = vi.spyOn(reader, 'updateNickname').mockResolvedValue(undefined)
    const warningSpy = vi.spyOn(ElMessage, 'warning').mockImplementation(() => undefined as never)

    await w.find('[data-nickname-trigger]').trigger('click')
    await flushPromises()
    await dialogInput().setValue('   ')
    await clickSave()
    await flushPromises()

    expect(updateSpy).not.toHaveBeenCalled()
    expect(warningSpy).toHaveBeenCalledWith('请输入昵称')
  })

  it('修改失败时提示错误并保持弹窗打开', async () => {
    const { w, reader } = await mountNav((item) => {
      item.token = 't-1'
      item.nickname = '当前昵称'
    })
    vi.spyOn(reader, 'updateNickname').mockRejectedValue(new Error('修改失败'))
    const errorSpy = vi.spyOn(ElMessage, 'error').mockImplementation(() => undefined as never)

    await w.find('[data-nickname-trigger]').trigger('click')
    await flushPromises()
    await dialogInput().setValue('新昵称')
    await clickSave()
    await flushPromises()

    expect(errorSpy).toHaveBeenCalledWith('修改失败')
    expect(isDialogOpen()).toBe(true)
  })
})
