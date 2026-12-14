import { describe, expect, it } from 'vitest'
import { insertImageMarkdown } from './markdownInsert'

describe('Markdown 图片插入', () => {
  it('替换选区为图片语法并把光标放到插入内容之后', () => {
    const result = insertImageMarkdown('前选中后', 1, 3, 'https://x/a.png', '图')
    const snippet = '![图](https://x/a.png)'
    expect(result.content).toBe(`前${snippet}后`)
    expect(result.cursor).toBe(1 + snippet.length)
  })

  it('没有选区时在光标处插入', () => {
    const result = insertImageMarkdown('ab', 1, 1, 'u', 'x')
    const snippet = '![x](u)'
    expect(result.content).toBe('a![x](u)b')
    expect(result.cursor).toBe(1 + snippet.length)
  })

  it('位置超过末尾时追加到末尾', () => {
    const result = insertImageMarkdown('正文', 99, 120, 'https://x/a.png', '图')
    expect(result.content).toBe('正文![图](https://x/a.png)')
    expect(result.cursor).toBe(result.content.length)
  })

  it('位置小于 0 时夹到开头', () => {
    const result = insertImageMarkdown('正文', -5, -1, 'u', 'x')
    expect(result.content).toBe('![x](u)正文')
    expect(result.cursor).toBe('![x](u)'.length)
  })
})
