import { afterEach, describe, expect, it } from 'vitest'
import { clearArticleMeta, setArticleMeta } from './pageMeta'

describe('文章分享元数据', () => {
  afterEach(() => {
    clearArticleMeta()
    document.title = ''
  })

  it('设置当前文章的标题描述与规范链接', () => {
    setArticleMeta({ title: '文章标题', excerpt: '文章摘要', slug: 'first' })

    expect(document.head.querySelector('meta[name="description"]')?.getAttribute('content')).toBe('文章摘要')
    expect(document.head.querySelector('meta[property="og:title"]')?.getAttribute('content')).toBe('文章标题')
    expect(document.head.querySelector('meta[property="og:description"]')?.getAttribute('content')).toBe('文章摘要')
    expect(document.head.querySelector('meta[property="og:url"]')?.getAttribute('content')).toBe(`${window.location.origin}/posts/first`)
    expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(`${window.location.origin}/posts/first`)
  })

  it('更新文章时移除旧标签，避免重复或残留', () => {
    setArticleMeta({ title: '旧文章', excerpt: '旧摘要', slug: 'old' })
    const oldMeta = document.head.querySelector('meta[property="og:title"]')!
    oldMeta.setAttribute('data-old', '1')

    setArticleMeta({ title: '新文章', excerpt: '新摘要', slug: 'new' })

    expect(document.head.querySelectorAll('meta[property="og:title"]')).toHaveLength(1)
    expect(document.head.querySelector('meta[property="og:title"]')?.getAttribute('content')).toBe('新文章')
    expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(`${window.location.origin}/posts/new`)
  })

  it('清理后不残留文章标签', () => {
    setArticleMeta({ title: '文章标题', excerpt: '文章摘要', slug: 'first' })
    clearArticleMeta()

    expect(document.head.querySelector('meta[name="description"]')).toBeNull()
    expect(document.head.querySelector('meta[property="og:title"]')).toBeNull()
    expect(document.head.querySelector('link[rel="canonical"]')).toBeNull()
  })
})
