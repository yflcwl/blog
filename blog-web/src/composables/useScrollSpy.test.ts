import { mount } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import { HEADING_OFFSET, pickActiveHeading, readHeadings, useScrollSpy } from './useScrollSpy'

/** 带两个标题的容器，标题距离页面顶部的位置由参数指定。 */
function mountSpy(firstTop: number, secondTop: number) {
  const content = ref<HTMLElement | null>(null)
  let spy: ReturnType<typeof useScrollSpy> | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        spy = useScrollSpy(content)
        return () => h('div', { ref: content }, [h('h2', { id: 'h-1' }, '一'), h('h3', { id: 'h-2' }, '二')])
      },
    }),
  )
  vi.spyOn(wrapper.element.children[0], 'getBoundingClientRect').mockReturnValue({ top: firstTop } as DOMRect)
  vi.spyOn(wrapper.element.children[1], 'getBoundingClientRect').mockReturnValue({ top: secondTop } as DOMRect)
  return { wrapper, spy: spy! }
}

describe('目录跟随滚动', () => {
  it('没有标题时没有高亮项', () => {
    expect(pickActiveHeading([])).toBeNull()
  })

  it('所有标题都还在阈值线下方时高亮第一项', () => {
    expect(
      pickActiveHeading([
        { id: 'h-1', top: HEADING_OFFSET + 1 },
        { id: 'h-2', top: 500 },
      ]),
    ).toBe('h-1')
  })

  it('高亮已经越过阈值线的最后一个标题', () => {
    expect(
      pickActiveHeading([
        { id: 'h-1', top: -300 },
        { id: 'h-2', top: HEADING_OFFSET },
        { id: 'h-3', top: 400 },
      ]),
    ).toBe('h-2')
  })

  it('读取正文中的二级和三级标题', () => {
    const root = document.createElement('div')
    root.innerHTML = '<h1 id="h-0">标题</h1><h2 id="h-1">一</h2><p>正文</p><h3 id="h-2">二</h3>'

    expect(readHeadings(root)).toEqual([
      { id: 'h-1', text: '一', level: 2 },
      { id: 'h-2', text: '二', level: 3 },
    ])
  })

  it('页面滚动和尺寸变化时重新计算，卸载时移除监听', () => {
    const add = vi.spyOn(window, 'addEventListener')
    const remove = vi.spyOn(window, 'removeEventListener')
    const { wrapper, spy } = mountSpy(0, 300)

    expect(add.mock.calls.map((call) => call[0])).toEqual(['scroll', 'resize'])
    spy.update()
    expect(spy.activeId.value).toBe('h-1')

    wrapper.unmount()
    expect(remove.mock.calls.map((call) => call[0])).toEqual(['scroll', 'resize'])
  })
})
