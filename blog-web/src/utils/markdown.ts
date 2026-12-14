import MarkdownIt from 'markdown-it'

// 语法高亮统一由 useCodeBlocks 在挂载后执行，避免渲染阶段重复高亮两次
const md: InstanceType<typeof MarkdownIt> = new MarkdownIt({
  html: false,
  linkify: true,
  breaks: false,
})

/** 把 Markdown 正文渲染成 HTML，供编辑器右侧预览使用。 */
export function renderMarkdown(source: string): string {
  return md.render(source)
}
