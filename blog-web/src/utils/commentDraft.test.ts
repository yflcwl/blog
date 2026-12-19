import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  clearCommentDrafts,
  clearCommentDraftsExceptAccount,
  loadCommentDraft,
  removeCommentDraft,
  saveCommentDraft,
} from './commentDraft'

describe('评论草稿', () => {
  beforeEach(() => {
    sessionStorage.clear()
  })

  afterEach(() => {
    sessionStorage.clear()
  })

  it('按账号和文章分别保存与读取草稿', () => {
    saveCommentDraft('u1', 'p1', '账号一的草稿')
    saveCommentDraft('u2', 'p1', '账号二的草稿')
    saveCommentDraft('u1', 'p2', '另一篇文章的草稿')

    expect(loadCommentDraft('u1', 'p1')).toBe('账号一的草稿')
    expect(loadCommentDraft('u2', 'p1')).toBe('账号二的草稿')
    expect(loadCommentDraft('u1', 'p2')).toBe('另一篇文章的草稿')
    expect(loadCommentDraft('u2', 'p2')).toBe('')
  })

  it('保存同一账号同一篇文章的新草稿会覆盖旧内容', () => {
    saveCommentDraft('u1', 'p1', '旧内容')
    saveCommentDraft('u1', 'p1', '新内容')

    expect(loadCommentDraft('u1', 'p1')).toBe('新内容')
  })

  it('删除单条草稿不影响其他草稿', () => {
    saveCommentDraft('u1', 'p1', '一')
    saveCommentDraft('u1', 'p2', '二')

    removeCommentDraft('u1', 'p1')

    expect(loadCommentDraft('u1', 'p1')).toBe('')
    expect(loadCommentDraft('u1', 'p2')).toBe('二')
  })

  it('换账号时只保留新账号的草稿', () => {
    saveCommentDraft('u1', 'p1', '一')
    saveCommentDraft('u2', 'p1', '二')
    saveCommentDraft('u2', 'p2', '三')

    clearCommentDraftsExceptAccount('u2')

    expect(loadCommentDraft('u1', 'p1')).toBe('')
    expect(loadCommentDraft('u2', 'p1')).toBe('二')
    expect(loadCommentDraft('u2', 'p2')).toBe('三')
  })

  it('清空全部草稿并忽略损坏的本地数据', () => {
    saveCommentDraft('u1', 'p1', '一')
    clearCommentDrafts()
    expect(loadCommentDraft('u1', 'p1')).toBe('')

    sessionStorage.setItem('blog.commentDrafts', '{broken')
    expect(loadCommentDraft('u1', 'p1')).toBe('')
    saveCommentDraft('u1', 'p2', '二')
    expect(loadCommentDraft('u1', 'p2')).toBe('二')
  })
})
