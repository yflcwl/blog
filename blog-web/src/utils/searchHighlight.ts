/** 文章正文或搜索结果中的关键词高亮。返回的是 HTML 片段，文字部分都已转义，只有高亮标记是标签。 */

const HIGHLIGHT_OPEN = '<mark class="search-hl">'
const HIGHLIGHT_CLOSE = '</mark>'

const ENTITIES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}

function escapeHtml(text: string) {
  return text.replace(/[&<>"']/g, (char) => ENTITIES[char])
}

/**
 * 给 text 中命中 query 的部分加上高亮标记，不区分大小写。
 * 先在原文上查找，再逐段转义：如果先转义再查找，关键词 “amp” 会命中 “&amp;” 的中间，把实体拆坏。
 */
export function highlightMatches(text: string, query: string): string {
  if (!query) {
    return escapeHtml(text)
  }
  const haystack = text.toLowerCase()
  const needle = query.toLowerCase()
  // 个别字符转小写后长度会变化，此时原文和查找用的文字位置对不上，不做高亮
  if (haystack.length !== text.length) {
    return escapeHtml(text)
  }
  let result = ''
  let cursor = 0
  let found = haystack.indexOf(needle)
  while (found !== -1) {
    result += escapeHtml(text.slice(cursor, found))
    result += HIGHLIGHT_OPEN + escapeHtml(text.slice(found, found + needle.length)) + HIGHLIGHT_CLOSE
    cursor = found + needle.length
    found = haystack.indexOf(needle, cursor)
  }
  return result + escapeHtml(text.slice(cursor))
}
