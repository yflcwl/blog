import { describe, expect, it } from 'vitest'
import { activeNav, LIST_ROUTES, listReturnTarget, type NavName } from './navState'

describe('导航高亮', () => {
  it('列表页高亮自己', () => {
    for (const name of LIST_ROUTES) {
      expect(activeNav({ name }, 'archive')).toBe(name)
    }
  })

  it('文章页高亮来源列表页', () => {
    expect(activeNav({ name: 'post' }, 'tags')).toBe('tags')
  })

  it('没有来源列表页时文章页高亮首页', () => {
    expect(activeNav({ name: 'post' }, null)).toBe('home')
  })

  it('其他页面不高亮任何导航项', () => {
    expect(activeNav({ name: 'about-page-x' as NavName }, 'home')).toBeNull()
  })
})

describe('文章页的返回列表', () => {
  it('站内进入文章时回到浏览器的上一页', () => {
    expect(listReturnTarget('/tags?tag=设计', 'home')).toEqual({ kind: 'back' })
  })

  it('直接打开文章时回到来源列表页', () => {
    expect(listReturnTarget(null, 'tags')).toEqual({ kind: 'path', path: '/tags' })
    expect(listReturnTarget(null, 'home')).toEqual({ kind: 'path', path: '/' })
  })
})
