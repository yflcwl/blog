import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus, { ElMessage } from 'element-plus'
import { createMemoryHistory, createRouter } from 'vue-router'
import CommentSection from './CommentSection.vue'
import { addComment, getComments, type CommentItem } from '../api/posts'
import { ApiError } from '../api/http'
import { useReaderStore } from '../stores/reader'
import { loadCommentDraft, saveCommentDraft } from '../utils/commentDraft'

vi.mock('../api/posts', () => ({
  getComments: vi.fn(),
  addComment: vi.fn(),
}))

const getCommentsMock = vi.mocked(getComments)
const addCommentMock = vi.mocked(addComment)
const Stub = { render: () => null }
let wrapper: VueWrapper | null = null

function deferred<T>() {
  let resolve: (value: T) => void = () => {}
  let reject: (reason?: unknown) => void = () => {}
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

function comment(overrides: Partial<CommentItem> = {}): CommentItem {
  return {
    id: 'c1',
    nickname: '昵称甲',
    content: '好文',
    createdAt: '2026-12-19T10:00:00',
    ...overrides,
  }
}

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

async function mountComments(
  options: {
    postId?: string
    loggedIn?: boolean
    token?: string
    account?: string
    nickname?: string
    path?: string
  } = {},
) {
  if (options.loggedIn) {
    localStorage.setItem('blog.readerToken', options.token ?? 'reader-token')
    localStorage.setItem('blog.readerNickname', options.nickname ?? '测试读者')
    if (options.account !== undefined) {
      localStorage.setItem('blog.readerAccount', options.account)
    }
  }
  const pinia = createPinia()
  setActivePinia(pinia)
  const router = createTestRouter()
  await router.push(options.path ?? '/posts/test')
  await router.isReady()
  wrapper = mount(CommentSection, {
    props: { postId: options.postId ?? 'p1' },
    attachTo: document.body,
    global: { plugins: [ElementPlus, router, pinia] },
  })
  await flushPromises()
  return wrapper
}

function stubLogin(account: string, nickname: string, token: string) {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          code: 0,
          message: 'ok',
          data: { token, username: account, nickname, email: `${account}@test.com` },
        }),
        { status: 200 },
      ),
    ),
  )
}

function base64Url(value: unknown) {
  const bytes = new TextEncoder().encode(JSON.stringify(value))
  let binary = ''
  for (const byte of bytes) {
    binary += String.fromCharCode(byte)
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function jwtWithSubject(subject: string | number, tokenId: string) {
  return `${base64Url({ alg: 'HS256', typ: 'JWT' })}.${base64Url({ sub: subject, jti: tokenId })}.signature`
}

function submitButton(w: VueWrapper) {
  return w.findAll('button').find((button) => button.text().includes('发表评论'))
}

function retryButton(w: VueWrapper) {
  return w.findAll('button').find((button) => button.text().includes('重试'))
}

function textareaValue(w: VueWrapper) {
  return (w.find('textarea').element as HTMLTextAreaElement).value
}

describe('文章评论区', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    document.body.innerHTML = ''
    getCommentsMock.mockReset()
    addCommentMock.mockReset()
  })

  afterEach(() => {
    wrapper?.unmount()
    wrapper = null
    document.body.innerHTML = ''
    localStorage.clear()
    sessionStorage.clear()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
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

  it('加载中显示加载状态且不闪空态', async () => {
    const pending = deferred<CommentItem[]>()
    getCommentsMock.mockReturnValue(pending.promise)

    const w = await mountComments()

    expect(getCommentsMock).toHaveBeenCalledWith('p1')
    expect(w.text()).not.toContain('还没有评论')
    expect(w.text()).toContain('加载')

    pending.resolve([])
    await flushPromises()

    expect(w.text()).toContain('还没有评论')
  })

  it('成功返回空列表时显示空态', async () => {
    getCommentsMock.mockResolvedValue([])

    const w = await mountComments()

    expect(w.text()).toContain('还没有评论')
    expect(w.text()).not.toContain('加载失败')
  })

  it('加载失败显示重试入口，重试成功后显示评论', async () => {
    getCommentsMock
      .mockRejectedValueOnce(new Error('网络错误'))
      .mockResolvedValueOnce([comment()])

    const w = await mountComments()

    expect(w.text()).toContain('加载失败')
    expect(w.text()).not.toContain('还没有评论')

    const retry = retryButton(w)
    expect(retry).toBeTruthy()
    await retry!.trigger('click')
    await flushPromises()

    expect(getCommentsMock).toHaveBeenCalledTimes(2)
    expect(w.text()).toContain('昵称甲')
    expect(w.text()).not.toContain('加载失败')
  })

  it('加载失败后重试仍失败时继续保持失败状态', async () => {
    getCommentsMock.mockRejectedValue(new Error('网络错误'))

    const w = await mountComments()
    await retryButton(w)!.trigger('click')
    await flushPromises()

    expect(getCommentsMock).toHaveBeenCalledTimes(2)
    expect(w.text()).toContain('加载失败')
    expect(w.text()).not.toContain('还没有评论')
  })

  it('切换文章后丢弃旧请求，旧响应不会覆盖新文章', async () => {
    const first = deferred<CommentItem[]>()
    const second = deferred<CommentItem[]>()
    getCommentsMock.mockImplementation((postId) => (postId === 'p1' ? first.promise : second.promise))

    const w = await mountComments({ postId: 'p1' })
    expect(getCommentsMock).toHaveBeenCalledWith('p1')

    await w.setProps({ postId: 'p2' })
    await flushPromises()
    expect(getCommentsMock).toHaveBeenLastCalledWith('p2')
    expect(w.text()).not.toContain('还没有评论')

    second.resolve([comment({ id: 'c2', content: '新文章评论' })])
    await flushPromises()
    expect(w.text()).toContain('新文章评论')

    first.resolve([comment({ id: 'c1', content: '旧文章评论' })])
    await flushPromises()
    expect(w.text()).toContain('新文章评论')
    expect(w.text()).not.toContain('旧文章评论')
  })

  it('切换文章后旧请求失败不会让新文章显示失败状态', async () => {
    const first = deferred<CommentItem[]>()
    const second = deferred<CommentItem[]>()
    getCommentsMock.mockImplementation((postId) => (postId === 'p1' ? first.promise : second.promise))

    const w = await mountComments({ postId: 'p1' })
    await w.setProps({ postId: 'p2' })
    await flushPromises()

    second.resolve([comment({ id: 'c2', content: '新文章评论' })])
    await flushPromises()
    first.reject(new Error('旧文章请求失败'))
    await flushPromises()

    expect(w.text()).toContain('新文章评论')
    expect(w.text()).not.toContain('加载失败')
  })

  it('切换文章后加载期间不显示上一篇文章的评论', async () => {
    const next = deferred<CommentItem[]>()
    getCommentsMock
      .mockResolvedValueOnce([comment({ content: '上一篇文章评论' })])
      .mockReturnValueOnce(next.promise)

    const w = await mountComments({ postId: 'p1' })
    expect(w.text()).toContain('上一篇文章评论')

    await w.setProps({ postId: 'p2' })
    await flushPromises()

    expect(w.text()).not.toContain('上一篇文章评论')
    expect(w.text()).not.toContain('还没有评论')

    next.resolve([comment({ content: '当前文章评论' })])
    await flushPromises()
    expect(w.text()).toContain('当前文章评论')
  })

  it('发表失败时保留正文并允许重试，重试成功只添加一条评论并清空正文', async () => {
    getCommentsMock.mockResolvedValue([])
    addCommentMock
      .mockRejectedValueOnce(new Error('发表失败，请稍后再试'))
      .mockResolvedValueOnce(comment({ id: 'c1', content: '重试的评论' }))

    const w = await mountComments({ loggedIn: true })
    await w.find('textarea').setValue('重试的评论')
    await submitButton(w)!.trigger('click')
    await flushPromises()

    expect(addCommentMock).toHaveBeenCalledTimes(1)
    expect(addCommentMock).toHaveBeenCalledWith('p1', '重试的评论', 'reader-token')
    expect(textareaValue(w)).toBe('重试的评论')
    expect(w.text()).toContain('发表失败，请稍后再试')

    await submitButton(w)!.trigger('click')
    await flushPromises()

    expect(addCommentMock).toHaveBeenCalledTimes(2)
    expect(w.findAll('.el-avatar')).toHaveLength(1)
    expect(w.text()).toContain('重试的评论')
    expect(w.text()).not.toContain('发表失败，请稍后再试')
    expect(textareaValue(w)).toBe('')
  })

  it('连续重复点击发表只提交一次且只显示一条评论', async () => {
    getCommentsMock.mockResolvedValue([])
    const pending = deferred<CommentItem>()
    addCommentMock.mockReturnValueOnce(pending.promise)

    const w = await mountComments({ loggedIn: true })
    await w.find('textarea').setValue('只发一次')
    const button = submitButton(w)!
    const firstClick = button.trigger('click')
    const secondClick = button.trigger('click')
    await Promise.all([firstClick, secondClick])
    await flushPromises()

    expect(addCommentMock).toHaveBeenCalledTimes(1)

    pending.resolve(comment({ id: 'c1', content: '只发一次' }))
    await flushPromises()

    expect(w.findAll('.el-avatar')).toHaveLength(1)
    expect(textareaValue(w)).toBe('')
  })

  it('切换文章后旧发表结果不会污染新文章', async () => {
    getCommentsMock.mockImplementation((postId) =>
      Promise.resolve(postId === 'p1' ? [] : [comment({ id: 'c2', content: '新文章评论' })]),
    )
    const pending = deferred<CommentItem>()
    addCommentMock.mockReturnValueOnce(pending.promise)
    const successSpy = vi.spyOn(ElMessage, 'success')

    const w = await mountComments({ postId: 'p1', loggedIn: true })
    await w.find('textarea').setValue('旧文章评论')
    await submitButton(w)!.trigger('click')

    await w.setProps({ postId: 'p2' })
    await flushPromises()
    expect(w.text()).toContain('新文章评论')
    await w.find('textarea').setValue('新文章草稿')

    pending.resolve(comment({ id: 'c1', content: '旧文章评论' }))
    await flushPromises()

    expect(w.findAll('.el-avatar')).toHaveLength(1)
    expect(w.text()).not.toContain('旧文章评论')
    expect(textareaValue(w)).toBe('新文章草稿')
    expect(successSpy).not.toHaveBeenCalled()
  })

  it('切换文章后旧发表失败不会影响新文章', async () => {
    getCommentsMock.mockImplementation((postId) =>
      Promise.resolve(postId === 'p1' ? [] : [comment({ id: 'c2', content: '新文章评论' })]),
    )
    const pending = deferred<CommentItem>()
    addCommentMock.mockReturnValueOnce(pending.promise)

    const w = await mountComments({ postId: 'p1', loggedIn: true })
    await w.find('textarea').setValue('旧文章评论')
    await submitButton(w)!.trigger('click')

    await w.setProps({ postId: 'p2' })
    await flushPromises()
    await w.find('textarea').setValue('新文章草稿')

    pending.reject(new Error('旧文章发表失败'))
    await flushPromises()

    expect(w.text()).toContain('新文章评论')
    expect(w.text()).not.toContain('旧文章发表失败')
    expect(textareaValue(w)).toBe('新文章草稿')
  })

  it('评论提交遇到 401 时保存草稿、清空输入并显示登录过期提示，登录链接保留当前完整路径', async () => {
    getCommentsMock.mockResolvedValue([])
    addCommentMock.mockRejectedValueOnce(new ApiError(2000, '登录已过期', 401))

    const w = await mountComments({
      loggedIn: true,
      token: 'reader-token',
      account: 'u1',
      nickname: '甲',
      path: '/posts/test?tab=1#comments',
    })
    await w.find('textarea').setValue('过期前写的评论')
    await submitButton(w)!.trigger('click')
    await flushPromises()

    expect(addCommentMock).toHaveBeenCalledTimes(1)
    expect(addCommentMock).toHaveBeenCalledWith('p1', '过期前写的评论', 'reader-token')
    expect(loadCommentDraft('u1', 'p1')).toBe('过期前写的评论')
    expect(w.text()).toContain('登录已过期')
    expect(w.text()).toContain('去登录')
    expect(w.find('textarea').exists()).toBe(false)
    const reader = useReaderStore()
    expect(reader.isLoggedIn).toBe(false)
    expect(reader.sessionEndReason).toBe('expired')

    const loginLink = w.findAll('a').find((link) => link.text().includes('去登录'))
    expect(loginLink).toBeTruthy()
    const href = new URL(loginLink!.attributes('href') ?? '', 'http://localhost')
    expect(href.pathname).toBe('/login')
    expect(href.searchParams.get('redirect')).toBe('/posts/test?tab=1#comments')
  })

  it('即使会话已被请求层清理，评论 401 仍会暂存草稿并显示过期提示', async () => {
    getCommentsMock.mockResolvedValue([])
    addCommentMock.mockImplementationOnce(async () => {
      const reader = useReaderStore()
      reader.expireSession('reader-token')
      throw new ApiError(2000, '登录已过期', 401)
    })

    const w = await mountComments({
      loggedIn: true,
      token: 'reader-token',
      account: 'u1',
      nickname: '甲',
    })
    await w.find('textarea').setValue('请求层已清理的草稿')
    await submitButton(w)!.trigger('click')
    await flushPromises()

    expect(loadCommentDraft('u1', 'p1')).toBe('请求层已清理的草稿')
    expect(w.text()).toContain('登录已过期')
    expect(w.find('textarea').exists()).toBe(false)
    const reader = useReaderStore()
    expect(reader.lastExpiredToken).toBe('reader-token')
    expect(reader.sessionEndReason).toBe('expired')
  })

  it('同账号重新登录并回到同一篇文章时恢复草稿且不自动发表', async () => {
    getCommentsMock.mockResolvedValue([])
    addCommentMock.mockRejectedValueOnce(new ApiError(2000, '登录已过期', 401))
    const successSpy = vi.spyOn(ElMessage, 'success')

    const first = await mountComments({
      loggedIn: true,
      token: 'reader-token',
      account: 'u1',
      nickname: '甲',
    })
    const reader = useReaderStore()
    await first.find('textarea').setValue('同账号草稿')
    await submitButton(first)!.trigger('click')
    await flushPromises()
    expect(loadCommentDraft('u1', 'p1')).toBe('同账号草稿')
    expect(reader.isLoggedIn).toBe(false)

    first.unmount()
    wrapper = null
    stubLogin('u1', '甲', 'reader-token-2')
    await reader.login('u1@test.com', 'secret')

    const w = await mountComments({ postId: 'p1', path: '/posts/test' })

    expect(textareaValue(w)).toBe('同账号草稿')
    expect(addCommentMock).toHaveBeenCalledTimes(1)
    expect(successSpy).not.toHaveBeenCalled()
  })

  it('不同账号重新登录不恢复原账号草稿', async () => {
    getCommentsMock.mockResolvedValue([])
    addCommentMock.mockRejectedValueOnce(new ApiError(2000, '登录已过期', 401))

    const first = await mountComments({
      loggedIn: true,
      token: 'reader-token',
      account: 'u1',
      nickname: '甲',
    })
    const reader = useReaderStore()
    await first.find('textarea').setValue('账号一的草稿')
    await submitButton(first)!.trigger('click')
    await flushPromises()
    expect(loadCommentDraft('u1', 'p1')).toBe('账号一的草稿')

    first.unmount()
    wrapper = null
    stubLogin('u2', '乙', 'reader-token-2')
    await reader.login('u2@test.com', 'secret')

    const w = await mountComments({ postId: 'p1', path: '/posts/test' })

    expect(textareaValue(w)).toBe('')
    expect(loadCommentDraft('u1', 'p1')).toBe('')
    expect(addCommentMock).toHaveBeenCalledTimes(1)
  })

  it('不同文章不恢复草稿，切回原文章仍可恢复', async () => {
    getCommentsMock.mockResolvedValue([])
    saveCommentDraft('u1', 'p1', '第一篇文章草稿')

    const w = await mountComments({
      loggedIn: true,
      token: 'reader-token',
      account: 'u1',
      nickname: '甲',
      postId: 'p1',
    })
    expect(textareaValue(w)).toBe('第一篇文章草稿')

    await w.setProps({ postId: 'p2' })
    await flushPromises()

    expect(getCommentsMock).toHaveBeenLastCalledWith('p2')
    expect(textareaValue(w)).toBe('')

    await w.setProps({ postId: 'p1' })
    await flushPromises()

    expect(textareaValue(w)).toBe('第一篇文章草稿')
  })

  it('发表成功后清理对应草稿并只添加一条评论', async () => {
    getCommentsMock.mockResolvedValue([])
    addCommentMock.mockResolvedValueOnce(comment({ id: 'c1', content: '草稿评论' }))
    saveCommentDraft('u1', 'p1', '草稿评论')
    saveCommentDraft('u1', 'p2', '另一篇文章草稿')

    const w = await mountComments({
      loggedIn: true,
      token: 'reader-token',
      account: 'u1',
      nickname: '甲',
      postId: 'p1',
    })
    expect(textareaValue(w)).toBe('草稿评论')

    await submitButton(w)!.trigger('click')
    await flushPromises()

    expect(addCommentMock).toHaveBeenCalledTimes(1)
    expect(loadCommentDraft('u1', 'p1')).toBe('')
    expect(loadCommentDraft('u1', 'p2')).toBe('另一篇文章草稿')
    expect(textareaValue(w)).toBe('')
    expect(w.findAll('.el-avatar')).toHaveLength(1)
  })

  it('主动退出登录清空全部评论草稿并隐藏输入框', async () => {
    getCommentsMock.mockResolvedValue([])
    saveCommentDraft('u1', 'p1', '账号一草稿')
    saveCommentDraft('u2', 'p2', '账号二草稿')

    const w = await mountComments({
      loggedIn: true,
      token: 'reader-token',
      account: 'u1',
      nickname: '甲',
    })
    expect(textareaValue(w)).toBe('账号一草稿')
    const reader = useReaderStore()

    reader.logout()
    await flushPromises()

    expect(reader.isLoggedIn).toBe(false)
    expect(loadCommentDraft('u1', 'p1')).toBe('')
    expect(loadCommentDraft('u2', 'p2')).toBe('')
    expect(w.find('textarea').exists()).toBe(false)
    expect(w.text()).toContain('登录后才能发表评论')
  })

  it('断网失败保留正文可重试且仍保持登录', async () => {
    getCommentsMock.mockResolvedValue([])
    addCommentMock
      .mockRejectedValueOnce(new ApiError(-1, '网络连接失败', 0))
      .mockResolvedValueOnce(comment({ id: 'c1', content: '断网重试' }))

    const w = await mountComments({
      loggedIn: true,
      token: 'reader-token',
      account: 'u1',
      nickname: '甲',
    })
    await w.find('textarea').setValue('断网重试')
    await submitButton(w)!.trigger('click')
    await flushPromises()

    const reader = useReaderStore()
    expect(textareaValue(w)).toBe('断网重试')
    expect(w.text()).toContain('网络连接失败')
    expect(reader.isLoggedIn).toBe(true)
    expect(reader.token).toBe('reader-token')
    expect(reader.sessionEndReason).toBeNull()
    expect(loadCommentDraft('u1', 'p1')).toBe('')

    await submitButton(w)!.trigger('click')
    await flushPromises()

    expect(addCommentMock).toHaveBeenCalledTimes(2)
    expect(w.findAll('.el-avatar')).toHaveLength(1)
    expect(textareaValue(w)).toBe('')
    expect(reader.isLoggedIn).toBe(true)
  })

  it('带草稿发表成功后立刻切到另一篇文章，原草稿被清理且新文章输入不被覆盖', async () => {
    getCommentsMock.mockImplementation((postId) =>
      Promise.resolve(postId === 'p1' ? [] : [comment({ id: 'c2', content: '新文章评论' })]),
    )
    const pending = deferred<CommentItem>()
    addCommentMock.mockReturnValueOnce(pending.promise)
    const successSpy = vi.spyOn(ElMessage, 'success')
    saveCommentDraft('u1', 'p1', '旧文章草稿')

    const w = await mountComments({
      loggedIn: true,
      token: 'reader-token',
      account: 'u1',
      nickname: '甲',
      postId: 'p1',
    })
    expect(textareaValue(w)).toBe('旧文章草稿')
    await submitButton(w)!.trigger('click')

    await w.setProps({ postId: 'p2' })
    await flushPromises()
    await w.find('textarea').setValue('新文章输入')

    pending.resolve(comment({ id: 'c1', content: '旧文章草稿' }))
    await flushPromises()

    expect(loadCommentDraft('u1', 'p1')).toBe('')
    expect(textareaValue(w)).toBe('新文章输入')
    expect(w.text()).toContain('新文章评论')
    expect(w.text()).not.toContain('旧文章草稿')
    expect(w.findAll('.el-avatar')).toHaveLength(1)
    expect(successSpy).not.toHaveBeenCalled()
  })

  it('发表请求在途切换账号后旧请求成功迟到不污染新账号界面', async () => {
    getCommentsMock.mockResolvedValue([])
    const pending = deferred<CommentItem>()
    addCommentMock.mockReturnValueOnce(pending.promise)
    const successSpy = vi.spyOn(ElMessage, 'success')

    const w = await mountComments({
      loggedIn: true,
      token: 'token-a',
      account: 'u1',
      nickname: '甲',
    })
    const reader = useReaderStore()
    await w.find('textarea').setValue('账号一在途评论')
    await submitButton(w)!.trigger('click')

    stubLogin('u2', '乙', 'token-b')
    await reader.login('u2@test.com', 'secret')
    await flushPromises()
    await w.find('textarea').setValue('账号二新输入')

    pending.resolve(comment({ id: 'old', content: '账号一在途评论' }))
    await flushPromises()

    expect(reader.token).toBe('token-b')
    expect(reader.account).toBe('u2')
    expect(textareaValue(w)).toBe('账号二新输入')
    expect(w.text()).not.toContain('账号一在途评论')
    expect(w.findAll('.el-avatar')).toHaveLength(0)
    expect(successSpy).not.toHaveBeenCalled()
  })

  it('发表请求在途切换账号后旧请求失败迟到不污染新账号界面', async () => {
    getCommentsMock.mockResolvedValue([])
    const pending = deferred<CommentItem>()
    addCommentMock.mockReturnValueOnce(pending.promise)

    const w = await mountComments({
      loggedIn: true,
      token: 'token-a',
      account: 'u1',
      nickname: '甲',
    })
    const reader = useReaderStore()
    await w.find('textarea').setValue('账号一旧输入')
    await submitButton(w)!.trigger('click')

    stubLogin('u2', '乙', 'token-b')
    await reader.login('u2@test.com', 'secret')
    await flushPromises()
    await w.find('textarea').setValue('账号二保留输入')

    pending.reject(new Error('账号一旧错误'))
    await flushPromises()

    expect(reader.isLoggedIn).toBe(true)
    expect(reader.token).toBe('token-b')
    expect(reader.sessionEndReason).toBeNull()
    expect(textareaValue(w)).toBe('账号二保留输入')
    expect(w.text()).not.toContain('账号一旧错误')
  })

  it('发表请求在途切换账号后旧令牌 401 迟到不保存草稿也不登出新账号', async () => {
    getCommentsMock.mockResolvedValue([])
    const pending = deferred<CommentItem>()
    addCommentMock.mockReturnValueOnce(pending.promise)

    const w = await mountComments({
      loggedIn: true,
      token: 'token-a',
      account: 'u1',
      nickname: '甲',
    })
    const reader = useReaderStore()
    await w.find('textarea').setValue('账号一旧请求')
    await submitButton(w)!.trigger('click')

    stubLogin('u2', '乙', 'token-b')
    await reader.login('u2@test.com', 'secret')
    await flushPromises()
    await w.find('textarea').setValue('账号二输入')

    pending.reject(new ApiError(2000, '登录已过期', 401))
    await flushPromises()

    expect(reader.isLoggedIn).toBe(true)
    expect(reader.token).toBe('token-b')
    expect(reader.account).toBe('u2')
    expect(reader.sessionEndReason).toBeNull()
    expect(reader.lastExpiredToken).toBe('')
    expect(loadCommentDraft('u1', 'p1')).toBe('')
    expect(textareaValue(w)).toBe('账号二输入')
    expect(w.text()).not.toContain('登录已过期')
    expect(w.text()).not.toContain('账号一旧请求')
    expect(addCommentMock).toHaveBeenCalledTimes(1)
  })

  it.each([
    {
      name: '成功',
      settle: (pending: ReturnType<typeof deferred<CommentItem>>) =>
        pending.resolve(comment({ id: 'old', content: '退出前评论' })),
    },
    {
      name: '失败',
      settle: (pending: ReturnType<typeof deferred<CommentItem>>) =>
        pending.reject(new Error('退出前请求失败')),
    },
    {
      name: '401',
      settle: (pending: ReturnType<typeof deferred<CommentItem>>) =>
        pending.reject(new ApiError(2000, '登录已过期', 401)),
    },
  ])('发表请求在途主动退出后旧请求$name迟到不污染界面也不保存草稿', async ({ settle }) => {
    getCommentsMock.mockResolvedValue([])
    const pending = deferred<CommentItem>()
    addCommentMock.mockReturnValueOnce(pending.promise)
    const successSpy = vi.spyOn(ElMessage, 'success')

    const w = await mountComments({
      loggedIn: true,
      token: 'token-a',
      account: 'u1',
      nickname: '甲',
    })
    const reader = useReaderStore()
    await w.find('textarea').setValue('退出前请求')
    await submitButton(w)!.trigger('click')

    reader.logout()
    await flushPromises()
    settle(pending)
    await flushPromises()

    expect(reader.isLoggedIn).toBe(false)
    expect(reader.sessionEndReason).toBe('logout')
    expect(reader.lastExpiredToken).toBe('')
    expect(loadCommentDraft('u1', 'p1')).toBe('')
    expect(w.find('textarea').exists()).toBe(false)
    expect(w.text()).toContain('登录后才能发表评论')
    expect(w.text()).not.toContain('登录已过期')
    expect(successSpy).not.toHaveBeenCalled()
    expect(addCommentMock).toHaveBeenCalledTimes(1)
  })

  it('旧会话缺少 account 但令牌含 sub 时，同用户重新登录恢复草稿且草稿不含令牌', async () => {
    getCommentsMock.mockResolvedValue([])
    addCommentMock.mockRejectedValueOnce(new ApiError(2000, '登录已过期', 401))
    const oldToken = jwtWithSubject('user-42', 'old')
    const newToken = jwtWithSubject('user-42', 'new')

    const first = await mountComments({
      loggedIn: true,
      token: oldToken,
      nickname: '旧读者',
    })
    const reader = useReaderStore()
    expect(reader.accountKey).toBe('user-42')
    await first.find('textarea').setValue('旧JWT会话草稿')
    await submitButton(first)!.trigger('click')
    await flushPromises()

    expect(loadCommentDraft('user-42', 'p1')).toBe('旧JWT会话草稿')
    expect(sessionStorage.getItem('blog.commentDrafts')).not.toContain(oldToken)

    first.unmount()
    wrapper = null
    stubLogin('u1', '旧读者', newToken)
    await reader.login('u1@test.com', 'secret')
    expect(reader.accountKey).toBe('user-42')
    expect(loadCommentDraft('user-42', 'p1')).toBe('旧JWT会话草稿')

    const w = await mountComments({ postId: 'p1', path: '/posts/test' })

    expect(textareaValue(w)).toBe('旧JWT会话草稿')
    expect(sessionStorage.getItem('blog.commentDrafts')).not.toContain(newToken)
    expect(addCommentMock).toHaveBeenCalledTimes(1)
  })

  it('旧会话 JWT 草稿在另一 userId 登录后不恢复并被清理', async () => {
    getCommentsMock.mockResolvedValue([])
    addCommentMock.mockRejectedValueOnce(new ApiError(2000, '登录已过期', 401))
    const oldToken = jwtWithSubject('user-42', 'old')
    const otherToken = jwtWithSubject('user-99', 'other')

    const first = await mountComments({
      loggedIn: true,
      token: oldToken,
      nickname: '旧读者',
    })
    const reader = useReaderStore()
    await first.find('textarea').setValue('旧JWT账号草稿')
    await submitButton(first)!.trigger('click')
    await flushPromises()
    expect(loadCommentDraft('user-42', 'p1')).toBe('旧JWT账号草稿')

    first.unmount()
    wrapper = null
    stubLogin('u2', '乙', otherToken)
    await reader.login('u2@test.com', 'secret')
    expect(reader.accountKey).toBe('user-99')
    expect(loadCommentDraft('user-42', 'p1')).toBe('')

    const w = await mountComments({ postId: 'p1', path: '/posts/test' })

    expect(textareaValue(w)).toBe('')
    expect(addCommentMock).toHaveBeenCalledTimes(1)
  })
})
