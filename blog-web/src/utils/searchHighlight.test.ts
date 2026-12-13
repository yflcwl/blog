import { describe, expect, it } from 'vitest'
import { highlightMatches } from './searchHighlight'

describe('搜索结果的关键词高亮', () => {
  it('没有关键词时只对文字做 HTML 转义', () => {
    expect(highlightMatches('a < b & c', '')).toBe('a &lt; b &amp; c')
  })

  it('给命中的部分加上高亮标记，不区分大小写', () => {
    expect(highlightMatches('浅色毛玻璃配色手记', '玻璃')).toBe('浅色毛<mark class="search-hl">玻璃</mark>配色手记')
    expect(highlightMatches('TypeScript', 'typescript')).toBe('<mark class="search-hl">TypeScript</mark>')
  })

  it('文字中带 script 标签时输出中不存在可执行的标签', () => {
    const html = highlightMatches('<script>alert(1)</script>', 'script')

    expect(html).toBe('&lt;<mark class="search-hl">script</mark>&gt;alert(1)&lt;/<mark class="search-hl">script</mark>&gt;')
    expect(html).not.toContain('<script')
  })

  it('关键词中的正则特殊字符按普通文字匹配', () => {
    expect(highlightMatches('a.b axb', 'a.b')).toBe('<mark class="search-hl">a.b</mark> axb')
  })

  it('关键词只匹配原文，不会匹配到转义后产生的实体名', () => {
    expect(highlightMatches('Tom & Jerry', 'amp')).toBe('Tom &amp; Jerry')
    expect(highlightMatches('Tom & Jerry', '&')).toBe('Tom <mark class="search-hl">&amp;</mark> Jerry')
  })
})
