/** 翻页区域中要显示的页码。gap 表示这里省略了若干页。 */
export type PageItem = { kind: 'page'; page: number } | { kind: 'gap' }

/** 总页数不超过这个数时列出每一页，再多就只列出第一页、最后一页和当前页前后各一页。 */
const MAX_VISIBLE_PAGES = 7

export function pageItems(page: number, pages: number): PageItem[] {
  if (pages <= MAX_VISIBLE_PAGES) {
    return Array.from({ length: pages }, (_, index) => ({ kind: 'page', page: index + 1 }) as PageItem)
  }
  const shown = new Set([1, pages, page - 1, page, page + 1])
  const items: PageItem[] = []
  for (let number = 1; number <= pages; number++) {
    if (shown.has(number)) {
      items.push({ kind: 'page', page: number })
    } else if (items.at(-1)?.kind !== 'gap') {
      items.push({ kind: 'gap' })
    }
  }
  return items
}
