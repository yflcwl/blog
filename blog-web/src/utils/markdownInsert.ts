export function insertImageMarkdown(
  content: string,
  start: number,
  end: number,
  url: string,
  alt: string,
): { content: string; cursor: number } {
  const from = Math.min(Math.max(start, 0), content.length)
  const to = Math.min(Math.max(end, from), content.length)
  const snippet = `![${alt}](${url})`
  return {
    content: content.slice(0, from) + snippet + content.slice(to),
    cursor: from + snippet.length,
  }
}
