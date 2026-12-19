import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useReaderStore } from './reader'
import { ApiError, http, setReaderUnauthorizedHandler } from '../api/http'
import { loadCommentDraft, saveCommentDraft } from '../utils/commentDraft'

function respondWith(data: unknown) {
  return new Response(JSON.stringify({ code: 0, message: 'ok', data }), { status: 200 })
}

function deferred<T>() {
  let resolve: (value: T) => void = () => {}
  let reject: (reason?: unknown) => void = () => {}
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

function loginResponse() {
  return respondWith({
    token: 't-1',
    username: 'u1',
    email: 'u1@test.com',
    nickname: '新昵称',
  })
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

describe('读者登录状态', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    vi.restoreAllMocks()
    setActivePinia(createPinia())
  })

  afterEach(() => {
    setReaderUnauthorizedHandler(null)
    vi.unstubAllGlobals()
  })

  it('登录后保存昵称并且不读取旧的 blog.readerUsername', async () => {
    localStorage.setItem('blog.readerUsername', 'old-name')
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(loginResponse()))
    const reader = useReaderStore()

    await reader.login('u1@test.com', 'secret')

    expect(reader.nickname).toBe('新昵称')
    expect(reader.isLoggedIn).toBe(true)
    expect(localStorage.getItem('blog.readerNickname')).toBe('新昵称')
  })

  it('只有旧 blog.readerUsername 时不会显示为已登录昵称', () => {
    localStorage.setItem('blog.readerUsername', 'old-name')
    const reader = useReaderStore()

    expect(reader.isLoggedIn).toBe(false)
    expect(reader.nickname).toBe('')
  })

  it('只有旧 token 和用户名但没有昵称时不算已登录', () => {
    localStorage.setItem('blog.readerToken', 't-old')
    localStorage.setItem('blog.readerUsername', 'old-name')
    const reader = useReaderStore()

    expect(reader.isLoggedIn).toBe(false)
    expect(reader.nickname).toBe('')
  })

  it('登录响应缺少昵称时不保存 undefined 也不进入已登录态', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
      respondWith({ token: 't-1', username: 'u1', email: 'u1@test.com' }),
    ))
    const reader = useReaderStore()

    await reader.login('u1@test.com', 'secret')

    expect(reader.isLoggedIn).toBe(false)
    expect(reader.nickname).toBe('')
    expect(localStorage.getItem('blog.readerNickname')).toBeNull()
  })

  it('本地缓存的昵称为空白时不进入已登录态', () => {
    localStorage.setItem('blog.readerToken', 't-1')
    localStorage.setItem('blog.readerNickname', '   ')
    const reader = useReaderStore()

    expect(reader.isLoggedIn).toBe(false)
  })

  it('修改昵称后更新状态和本地存储', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(loginResponse())
      .mockResolvedValueOnce(respondWith({ nickname: '改后昵称' }))
    vi.stubGlobal('fetch', fetchMock)
    const reader = useReaderStore()
    await reader.login('u1@test.com', 'secret')

    await reader.updateNickname('改后昵称')

    expect(reader.nickname).toBe('改后昵称')
    expect(localStorage.getItem('blog.readerNickname')).toBe('改后昵称')
    const [, init] = fetchMock.mock.calls[1] as [string, RequestInit]
    expect(init.method).toBe('PUT')
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer t-1')
  })

  it('退出登录清空令牌和昵称', async () => {
    localStorage.setItem('blog.readerToken', 't-1')
    localStorage.setItem('blog.readerNickname', '新昵称')
    const reader = useReaderStore()
    expect(reader.isLoggedIn).toBe(true)

    reader.logout()

    expect(reader.isLoggedIn).toBe(false)
    expect(reader.nickname).toBe('')
    expect(localStorage.getItem('blog.readerToken')).toBeNull()
    expect(localStorage.getItem('blog.readerNickname')).toBeNull()
  })

  it('登录响应把账号标识保存到新键，并暴露给草稿隔离使用', async () => {
    localStorage.setItem('blog.readerUsername', 'old-name')
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(loginResponse()))
    const reader = useReaderStore()

    await reader.login('u1@test.com', 'secret')

    expect(reader.account).toBe('u1')
    expect(reader.accountKey).toBe('u1')
    expect(localStorage.getItem('blog.readerAccount')).toBe('u1')
    expect(localStorage.getItem('blog.readerUsername')).toBe('old-name')
  })

  it('accountKey 优先使用 JWT sub，否则回退账号或昵称', () => {
    localStorage.setItem('blog.readerToken', jwtWithSubject('user-42', 'old'))
    localStorage.setItem('blog.readerNickname', '旧读者')
    let reader = useReaderStore()
    expect(reader.accountKey).toBe('user-42')

    setActivePinia(createPinia())
    localStorage.clear()
    localStorage.setItem('blog.readerToken', 'opaque-token')
    localStorage.setItem('blog.readerNickname', '只有昵称')
    reader = useReaderStore()
    expect(reader.accountKey).toBe('只有昵称')

    setActivePinia(createPinia())
    localStorage.setItem('blog.readerAccount', 'u1')
    reader = useReaderStore()
    expect(reader.accountKey).toBe('u1')
  })

  it('JWT sub 草稿键在重新登录同 userId 时保留，换 userId 时清理', async () => {
    const oldToken = jwtWithSubject('user-42', 'old')
    localStorage.setItem('blog.readerToken', oldToken)
    localStorage.setItem('blog.readerNickname', '旧读者')
    const sameUserToken = jwtWithSubject('user-42', 'new')
    const otherUserToken = jwtWithSubject('user-99', 'other')
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(respondWith({ token: sameUserToken, username: 'u1', nickname: '旧读者' }))
        .mockResolvedValueOnce(respondWith({ token: otherUserToken, username: 'u2', nickname: '乙' })),
    )
    const reader = useReaderStore()
    expect(reader.accountKey).toBe('user-42')
    saveCommentDraft('user-42', 'p1', '旧JWT草稿')

    await reader.login('u1@test.com', 'secret')

    expect(reader.accountKey).toBe('user-42')
    expect(loadCommentDraft('user-42', 'p1')).toBe('旧JWT草稿')
    expect(sessionStorage.getItem('blog.commentDrafts')).not.toContain(oldToken)
    expect(sessionStorage.getItem('blog.commentDrafts')).not.toContain(sameUserToken)

    await reader.login('u2@test.com', 'secret')

    expect(reader.accountKey).toBe('user-99')
    expect(loadCommentDraft('user-42', 'p1')).toBe('')
  })

  it('当前令牌对应的请求返回 401 时清理读者会话并记录过期，但保留评论草稿', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(loginResponse())
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ code: 2000, message: '未登录', data: null }), { status: 401 }),
        ),
    )
    const reader = useReaderStore()
    await reader.login('u1@test.com', 'secret')
    saveCommentDraft('u1', 'p1', '过期前的草稿')

    const error = await http
      .post('/api/posts/p1/comments', { content: '草稿' }, { Authorization: 'Bearer t-1' })
      .catch((e: unknown) => e)

    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).status).toBe(401)
    expect(reader.isLoggedIn).toBe(false)
    expect(reader.token).toBe('')
    expect(reader.nickname).toBe('')
    expect(reader.account).toBe('')
    expect(localStorage.getItem('blog.readerToken')).toBeNull()
    expect(localStorage.getItem('blog.readerNickname')).toBeNull()
    expect(localStorage.getItem('blog.readerAccount')).toBeNull()
    expect(reader.sessionEndReason).toBe('expired')
    expect(reader.lastExpiredToken).toBe('t-1')
    expect(loadCommentDraft('u1', 'p1')).toBe('过期前的草稿')
    expect(sessionStorage.getItem('blog.commentDrafts')).not.toContain('t-1')
  })

  it('旧令牌慢请求的 401 迟到时不会清掉新登录的账号', async () => {
    const pending = deferred<Response>()
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(respondWith({ token: 't-1', username: 'u1', nickname: '甲' }))
      .mockReturnValueOnce(pending.promise)
      .mockResolvedValueOnce(respondWith({ token: 't-2', username: 'u2', nickname: '乙' }))
    vi.stubGlobal('fetch', fetchMock)
    const reader = useReaderStore()
    await reader.login('u1@test.com', 'secret')

    const request = http
      .post('/api/posts/p1/comments', { content: '旧请求' }, { Authorization: 'Bearer t-1' })
      .catch((e: unknown) => e)
    await reader.login('u2@test.com', 'secret')
    pending.resolve(
      new Response(JSON.stringify({ code: 2000, message: '未登录', data: null }), { status: 401 }),
    )
    const error = await request

    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).status).toBe(401)
    expect(reader.isLoggedIn).toBe(true)
    expect(reader.token).toBe('t-2')
    expect(reader.nickname).toBe('乙')
    expect(reader.account).toBe('u2')
    expect(localStorage.getItem('blog.readerToken')).toBe('t-2')
    expect(localStorage.getItem('blog.readerAccount')).toBe('u2')
    expect(reader.sessionEndReason).toBeNull()
    expect(reader.lastExpiredToken).toBe('')
  })

  it('读者请求 403 或网络失败不清读者会话', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(loginResponse())
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ code: 4030, message: '无权限', data: null }), { status: 403 }),
      )
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
    vi.stubGlobal('fetch', fetchMock)
    const reader = useReaderStore()
    await reader.login('u1@test.com', 'secret')

    const forbidden = await http
      .post('/api/posts/p1/comments', { content: 'x' }, { Authorization: 'Bearer t-1' })
      .catch((e: unknown) => e)
    expect(forbidden).toBeInstanceOf(ApiError)
    expect((forbidden as ApiError).status).toBe(403)
    expect(reader.isLoggedIn).toBe(true)
    expect(reader.token).toBe('t-1')

    const offline = await http
      .post('/api/posts/p1/comments', { content: 'x' }, { Authorization: 'Bearer t-1' })
      .catch((e: unknown) => e)
    expect(offline).toBeInstanceOf(ApiError)
    expect((offline as ApiError).status).toBe(0)
    expect(reader.isLoggedIn).toBe(true)
    expect(reader.token).toBe('t-1')
    expect(reader.nickname).toBe('新昵称')
    expect(reader.account).toBe('u1')
    expect(reader.sessionEndReason).toBeNull()
  })

  it('主动退出清空读者会话、账号标识和全部评论草稿', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(loginResponse()))
    const reader = useReaderStore()
    await reader.login('u1@test.com', 'secret')
    saveCommentDraft('u1', 'p1', '账号一草稿')
    saveCommentDraft('u2', 'p2', '账号二草稿')

    reader.logout()

    expect(reader.isLoggedIn).toBe(false)
    expect(reader.token).toBe('')
    expect(reader.nickname).toBe('')
    expect(reader.account).toBe('')
    expect(localStorage.getItem('blog.readerToken')).toBeNull()
    expect(localStorage.getItem('blog.readerNickname')).toBeNull()
    expect(localStorage.getItem('blog.readerAccount')).toBeNull()
    expect(reader.sessionEndReason).toBe('logout')
    expect(reader.lastExpiredToken).toBe('')
    expect(loadCommentDraft('u1', 'p1')).toBe('')
    expect(loadCommentDraft('u2', 'p2')).toBe('')
  })

  it('登录和主动退出会重置实际过期令牌记录', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(respondWith({ token: 't-1', username: 'u1', nickname: '甲' }))
        .mockResolvedValueOnce(respondWith({ token: 't-2', username: 'u1', nickname: '甲' })),
    )
    const reader = useReaderStore()
    await reader.login('u1@test.com', 'secret')

    expect(reader.expireSession('t-1')).toBe(true)
    expect(reader.lastExpiredToken).toBe('t-1')

    await reader.login('u1@test.com', 'secret')
    expect(reader.lastExpiredToken).toBe('')

    expect(reader.expireSession('t-2')).toBe(true)
    expect(reader.lastExpiredToken).toBe('t-2')

    reader.logout()
    expect(reader.lastExpiredToken).toBe('')
  })

  it('换账号登录清理其他账号草稿，同账号重新登录保留自己的草稿', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(respondWith({ token: 't-1', username: 'u1', nickname: '甲' }))
      .mockResolvedValueOnce(respondWith({ token: 't-2', username: 'u2', nickname: '乙' }))
      .mockResolvedValueOnce(respondWith({ token: 't-3', username: 'u2', nickname: '乙' }))
    vi.stubGlobal('fetch', fetchMock)
    const reader = useReaderStore()
    await reader.login('u1@test.com', 'secret')
    saveCommentDraft('u1', 'p1', '账号一草稿')
    saveCommentDraft('u2', 'p2', '账号二草稿')

    await reader.login('u2@test.com', 'secret')

    expect(loadCommentDraft('u1', 'p1')).toBe('')
    expect(loadCommentDraft('u2', 'p2')).toBe('账号二草稿')
    expect(localStorage.getItem('blog.readerAccount')).toBe('u2')
    expect(sessionStorage.getItem('blog.commentDrafts')).not.toContain('t-2')

    await reader.login('u2@test.com', 'secret')

    expect(loadCommentDraft('u2', 'p2')).toBe('账号二草稿')
    expect(reader.account).toBe('u2')
    expect(reader.isLoggedIn).toBe(true)
  })
})
