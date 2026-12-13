import { describe, expect, it } from 'vitest'
import { pageTitle } from './pageTitle'

describe('浏览器标签页的标题', () => {
  it('页面没有自己的标题时只显示站名', () => {
    expect(pageTitle('', '我的博客')).toBe('我的博客')
  })

  it('页面有自己的标题时显示为“页面标题 · 站名”', () => {
    expect(pageTitle('归档', '我的博客')).toBe('归档 · 我的博客')
  })

  it('站名为空时不留下分隔符', () => {
    expect(pageTitle('归档', '')).toBe('归档')
    expect(pageTitle('', '')).toBe('')
  })
})
