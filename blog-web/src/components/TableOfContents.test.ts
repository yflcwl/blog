import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import TableOfContents from './TableOfContents.vue'

const headings = [
  { id: 'h-1', text: '1. 基本概念', level: 2 as const },
  { id: 'h-2', text: '1.1 主内存', level: 3 as const },
  { id: 'h-3', text: '1.2 本地内存', level: 3 as const },
  { id: 'h-4', text: '2. 三大特性', level: 2 as const },
  { id: 'h-5', text: '2.1 可见性', level: 3 as const },
]

describe('文章目录', () => {
  it('三级标题嵌套在所属二级标题下面', () => {
    const wrapper = mount(TableOfContents, { props: { headings, activeId: null } })

    const navChildren = wrapper.find('nav').element.children
    expect([...navChildren].map((el) => el.tagName)).toEqual(['A', 'DIV', 'A', 'DIV'])

    const firstGroup = wrapper.findAll('.toc-children')[0]!
    expect(firstGroup.findAll('a').map((item) => item.text())).toEqual(['1.1 主内存', '1.2 本地内存'])
    const secondGroup = wrapper.findAll('.toc-children')[1]!
    expect(secondGroup.findAll('a').map((item) => item.text())).toEqual(['2.1 可见性'])
  })

  it('点击嵌套目录项会通知跳转到对应标题', async () => {
    const wrapper = mount(TableOfContents, { props: { headings, activeId: null } })

    await wrapper.findAll('.toc-link-child')[0]!.trigger('click')

    expect(wrapper.emitted('select')).toEqual([['h-2']])
  })

  it('当前标题为三级标题时高亮对应嵌套项', () => {
    const wrapper = mount(TableOfContents, { props: { headings, activeId: 'h-3' } })

    expect(wrapper.findAll('.toc-link-child')[1]!.classes()).toContain('active')
    expect(wrapper.findAll('.toc-link')[0]!.classes()).not.toContain('active')
  })
})
