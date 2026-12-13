import { onBeforeUnmount, onMounted, ref, type Ref } from 'vue'

/** 标题的顶端越过这条线之后，目录改为高亮它。导航栏悬浮在页面顶部，所以这条线不在 0 的位置。 */
export const HEADING_OFFSET = 140

/** 正文中的二级和三级标题，目录用它生成列表。 */
export interface Heading {
  id: string
  text: string
  level: 2 | 3
}

function headingElements(root: ParentNode): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>('h2[id], h3[id]')]
}

export function readHeadings(root: ParentNode): Heading[] {
  return headingElements(root).map((heading) => ({
    id: heading.id,
    text: heading.textContent ?? '',
    level: heading.tagName === 'H2' ? 2 : 3,
  }))
}

/** 按从上到下的顺序给出标题，返回应该高亮的一个：已经越过阈值线的最后一个；一个都没越过时是第一个。 */
export function pickActiveHeading(headings: { id: string; top: number }[], offset: number = HEADING_OFFSET): string | null {
  let active = headings[0]?.id ?? null
  for (const heading of headings) {
    if (heading.top <= offset) {
      active = heading.id
    }
  }
  return active
}

/** 页面滚动时更新目录的高亮项。正文显示到页面上之后需要调用一次 update。 */
export function useScrollSpy(content: Ref<HTMLElement | null>) {
  const activeId = ref<string | null>(null)

  function update() {
    const root = content.value
    if (!root) {
      return
    }
    activeId.value = pickActiveHeading(
      headingElements(root).map((heading) => ({ id: heading.id, top: heading.getBoundingClientRect().top })),
    )
  }

  onMounted(() => {
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
  })
  onBeforeUnmount(() => {
    window.removeEventListener('scroll', update)
    window.removeEventListener('resize', update)
  })

  return { activeId, update }
}
