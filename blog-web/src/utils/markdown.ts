import MarkdownIt from 'markdown-it'
import hljs from 'highlight.js/lib/common'

const md: InstanceType<typeof MarkdownIt> = new MarkdownIt({
  html: false,
  linkify: true,
  breaks: false,
  highlight(code: string, language: string): string {
    if (language && hljs.getLanguage(language)) {
      return `<pre class="hljs"><code class="language-${language}">${hljs.highlight(code, { language }).value}</code></pre>`
    }
    return `<pre class="hljs"><code>${md.utils.escapeHtml(code)}</code></pre>`
  },
})

/** 把 Markdown 正文渲染成 HTML，供编辑器右侧预览使用。 */
export function renderMarkdown(source: string): string {
  return md.render(source)
}
