import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import ElementPlus from 'element-plus'
import AuthView from './AuthView.vue'
import { register } from '../api/register'

vi.mock('../api/register', () => ({
  register: vi.fn(),
  sendRegisterCode: vi.fn(),
}))

const registerMock = vi.mocked(register)
const Stub = { render: () => null }

let wrapper: VueWrapper | null = null

function createTestRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'home', component: Stub },
      { path: '/login', name: 'login', component: Stub },
      { path: '/register', name: 'register', component: Stub },
    ],
  })
}

async function mountAt(path: string) {
  const router = createTestRouter()
  await router.push(path)
  await router.isReady()
  wrapper = mount(AuthView, {
    attachTo: document.body,
    global: { plugins: [createPinia(), ElementPlus, router] },
  })
  await flushPromises()
  return wrapper
}

function inputByPlaceholder(w: VueWrapper, placeholder: string) {
  return w.find(`input[placeholder="${placeholder}"]`)
}

async function fillRegisterForm(w: VueWrapper, nickname: string) {
  await inputByPlaceholder(w, '用于登录的用户名').setValue('new-reader')
  await inputByPlaceholder(w, '登录后显示的名字').setValue(nickname)
  await inputByPlaceholder(w, 'you@example.com').setValue('new-reader@test.com')
  await inputByPlaceholder(w, '6 位数字').setValue('123456')
  await inputByPlaceholder(w, '至少 6 位').setValue('reader-password')
}

function submitRegisterButton(w: VueWrapper) {
  const button = w.findAll('button').find((item) => item.text() === '注册')
  expect(button, '找不到注册按钮').toBeTruthy()
  return button!
}

describe('读者注册页', () => {
  beforeEach(() => {
    registerMock.mockReset()
    registerMock.mockResolvedValue(undefined)
  })

  afterEach(() => {
    wrapper?.unmount()
    wrapper = null
    document.body.innerHTML = ''
  })

  it('切到注册 tab 后显示昵称输入框', async () => {
    const w = await mountAt('/login')

    const registerTab = w.findAll('.el-tabs__item').find((item) => item.text() === '注册')
    expect(registerTab).toBeTruthy()
    await registerTab!.trigger('click')
    await flushPromises()

    expect(inputByPlaceholder(w, '登录后显示的名字').exists()).toBe(true)
  })

  it('注册时提交去除首尾空白的昵称', async () => {
    const w = await mountAt('/register')
    await fillRegisterForm(w, '  新昵称  ')

    await submitRegisterButton(w).trigger('click')
    await flushPromises()

    expect(registerMock).toHaveBeenCalledWith({
      username: 'new-reader',
      nickname: '新昵称',
      email: 'new-reader@test.com',
      code: '123456',
      password: 'reader-password',
    })
  })

  it('昵称只有空白时不提交并显示错误提示', async () => {
    const w = await mountAt('/register')
    await fillRegisterForm(w, '   ')

    await submitRegisterButton(w).trigger('click')
    await flushPromises()

    expect(registerMock).not.toHaveBeenCalled()
    expect(w.text()).toContain('请输入昵称')
  })
})
