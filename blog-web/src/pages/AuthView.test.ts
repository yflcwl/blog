import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'
import ElementPlus from 'element-plus'
import AuthView from './AuthView.vue'
import { login, register } from '../api/register'

vi.mock('../api/register', () => ({
  login: vi.fn(),
  register: vi.fn(),
  sendRegisterCode: vi.fn(),
  updateNickname: vi.fn(),
}))

const loginMock = vi.mocked(login)
const registerMock = vi.mocked(register)
const Stub = { render: () => null }

let wrapper: VueWrapper | null = null
let currentRouter: Router | null = null

function createTestRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'home', component: Stub },
      { path: '/posts/:slug', name: 'post', component: Stub },
      { path: '/login', name: 'login', component: Stub },
      { path: '/register', name: 'register', component: Stub },
    ],
  })
}

async function mountAt(path: string) {
  const router = createTestRouter()
  await router.push(path)
  await router.isReady()
  currentRouter = router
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

async function fillLoginForm(w: VueWrapper) {
  await inputByPlaceholder(w, '用户名或邮箱').setValue('new-reader')
  await inputByPlaceholder(w, '密码').setValue('reader-password')
}

function submitRegisterButton(w: VueWrapper) {
  const button = w.findAll('button').find((item) => item.text() === '注册')
  expect(button, '找不到注册按钮').toBeTruthy()
  return button!
}

function submitLoginButton(w: VueWrapper) {
  const button = w.findAll('button').find((item) => item.text() === '登录')
  expect(button, '找不到登录按钮').toBeTruthy()
  return button!
}

function clickTab(w: VueWrapper, label: string) {
  const tab = w.findAll('.el-tabs__item').find((item) => item.text() === label)
  expect(tab, `找不到 ${label} 标签`).toBeTruthy()
  return tab!
}

describe('读者注册页', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    loginMock.mockReset()
    loginMock.mockResolvedValue({
      token: 'reader-token',
      username: 'new-reader',
      email: 'new-reader@test.com',
      nickname: '测试读者',
    })
    registerMock.mockReset()
    registerMock.mockResolvedValue(undefined)
  })

  afterEach(() => {
    wrapper?.unmount()
    wrapper = null
    currentRouter = null
    document.body.innerHTML = ''
  })

  it('切到注册 tab 后显示昵称输入框', async () => {
    const w = await mountAt('/login')

    await clickTab(w, '注册').trigger('click')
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

  it('从带 query/hash 的文章进入登录，切注册后地址与表单同步并保留参数，刷新后一致', async () => {
    const redirect = '/posts/hello-world?tab=comments&from=search#comments'
    const w = await mountAt(
      `/login?redirect=${encodeURIComponent(redirect)}&source=nav#auth-top`,
    )
    expect(currentRouter!.currentRoute.value.name).toBe('login')

    await clickTab(w, '注册').trigger('click')
    await flushPromises()

    expect(currentRouter!.currentRoute.value.name).toBe('register')
    expect(currentRouter!.currentRoute.value.path).toBe('/register')
    expect(currentRouter!.currentRoute.value.query.redirect).toBe(redirect)
    expect(currentRouter!.currentRoute.value.query.source).toBe('nav')
    expect(currentRouter!.currentRoute.value.hash).toBe('#auth-top')
    expect(inputByPlaceholder(w, '登录后显示的名字').exists()).toBe(true)

    const fullPath = currentRouter!.currentRoute.value.fullPath
    w.unmount()
    wrapper = null
    const reloaded = await mountAt(fullPath)

    expect(currentRouter!.currentRoute.value.name).toBe('register')
    expect(currentRouter!.currentRoute.value.query.redirect).toBe(redirect)
    expect(currentRouter!.currentRoute.value.query.source).toBe('nav')
    expect(currentRouter!.currentRoute.value.hash).toBe('#auth-top')
    expect(inputByPlaceholder(reloaded, '登录后显示的名字').exists()).toBe(true)
  })

  it('注册成功后切回登录仍保留 redirect 与其他 query/hash', async () => {
    const redirect = '/posts/hello-world?from=register#comments'
    const w = await mountAt(
      `/register?redirect=${encodeURIComponent(redirect)}&source=nav#auth-top`,
    )
    await fillRegisterForm(w, '新昵称')

    await submitRegisterButton(w).trigger('click')
    await flushPromises()

    expect(registerMock).toHaveBeenCalledTimes(1)
    expect(currentRouter!.currentRoute.value.name).toBe('login')
    expect(currentRouter!.currentRoute.value.path).toBe('/login')
    expect(currentRouter!.currentRoute.value.query.redirect).toBe(redirect)
    expect(currentRouter!.currentRoute.value.query.source).toBe('nav')
    expect(currentRouter!.currentRoute.value.hash).toBe('#auth-top')
    expect(inputByPlaceholder(w, '登录后显示的名字').exists()).toBe(false)
    expect((inputByPlaceholder(w, '用户名或邮箱').element as HTMLInputElement).value).toBe(
      'new-reader',
    )
  })

  it('登录成功后返回原文章并保留 query 和 hash', async () => {
    const redirect = '/posts/hello-world?from=login&tab=1#comments'
    const w = await mountAt(
      `/login?redirect=${encodeURIComponent(redirect)}&source=nav#auth-top`,
    )
    await fillLoginForm(w)

    await submitLoginButton(w).trigger('click')
    await flushPromises()

    expect(loginMock).toHaveBeenCalledWith('new-reader', 'reader-password')
    const route = currentRouter!.currentRoute.value
    expect(route.path).toBe('/posts/hello-world')
    expect(route.query).toMatchObject({ from: 'login', tab: '1' })
    expect(route.hash).toBe('#comments')
  })

  it.each([
    'https://evil.example/path',
    'http://evil.example',
    '//evil.example/path',
    '/\\evil.example/path',
    '/%2f%2fevil.example',
    'javascript:alert(1)',
    '/login',
    '/login?x=1',
    '/login/sub',
    '/register',
    '/register/sub',
    '/admin/login',
    '/admin/login/reset',
    '/%E0%A4%A',
    '',
  ])('不安全的返回地址 %s 登录后统一回到首页', async (redirect) => {
    const w = await mountAt(`/login?redirect=${encodeURIComponent(redirect)}`)
    await fillLoginForm(w)

    await submitLoginButton(w).trigger('click')
    await flushPromises()

    expect(currentRouter!.currentRoute.value.name).toBe('home')
    expect(currentRouter!.currentRoute.value.path).toBe('/')
  })

  it('兼容旧 mode query：/login?mode=register 切到注册地址并保留其他参数', async () => {
    const redirect = '/posts/legacy?a=1#comments'
    const w = await mountAt(
      `/login?mode=register&redirect=${encodeURIComponent(redirect)}&from=old#top`,
    )
    await flushPromises()

    expect(currentRouter!.currentRoute.value.name).toBe('register')
    expect(currentRouter!.currentRoute.value.path).toBe('/register')
    expect(currentRouter!.currentRoute.value.query.redirect).toBe(redirect)
    expect(currentRouter!.currentRoute.value.query.from).toBe('old')
    expect(currentRouter!.currentRoute.value.query.mode).toBeUndefined()
    expect(currentRouter!.currentRoute.value.hash).toBe('#top')
    expect(inputByPlaceholder(w, '登录后显示的名字').exists()).toBe(true)
  })

  it('路由路径优先于旧 mode query', async () => {
    const w = await mountAt('/register?mode=login')
    await flushPromises()

    expect(currentRouter!.currentRoute.value.path).toBe('/register')
    expect(inputByPlaceholder(w, '登录后显示的名字').exists()).toBe(true)
  })
})
