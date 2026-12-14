import { describe, expect, it } from 'vitest'
import { renderMarkdown } from './markdown'

describe('Markdown 预览渲染', () => {
  it('渲染标题和段落', () => {
    expect(renderMarkdown('# 标题\n\n正文')).toContain('<h1>标题</h1>')
    expect(renderMarkdown('正文')).toContain('<p>正文</p>')
  })

  it('为代码块保留语言类名供 useCodeBlocks 高亮', () => {
    const html = renderMarkdown('```js\nconst a = 1\n```')
    expect(html).toContain('language-js')
    expect(html).toContain('<pre><code')
  })

  it('不解析原始 HTML，防止注入', () => {
    expect(renderMarkdown('<script>alert(1)</script>')).not.toContain('<script>')
  })

  it('把普通链接转为可点击的链接', () => {
    expect(renderMarkdown('看 https://example.com')).toContain('<a href="https://example.com"')
  })
})
