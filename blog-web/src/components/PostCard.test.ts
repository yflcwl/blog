import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import PostCard from './PostCard.vue'
import type { PostSummary } from '../api/posts'

const post: PostSummary = {
  id: '1',
  slug: 'first',
  title: '第一篇文章',
  excerpt: '摘要',
  readMinutes: 6,
  likes: 0,
  featured: false,
  publishedAt: '2026-12-06T10:30:00',
  tags: [],
}

const stubs = { RouterLink: { props: ['to'], template: '<a :href="JSON.stringify(to)"><slot /></a>' } }

describe('文章卡片', () => {
  it('显示标题、摘要、日期和阅读时长，点击进入文章页', () => {
    const wrapper = mount(PostCard, { props: { post }, global: { stubs } })

    expect(wrapper.text()).not.toContain('置顶')
    expect(wrapper.text()).toContain('第一篇文章')
    expect(wrapper.text()).toContain('2026-12-06')
    expect(wrapper.text()).toContain('约 6 分钟')
    expect(wrapper.attributes('href')).toBe(JSON.stringify({ name: 'post', params: { slug: 'first' } }))
  })

  it('没有时间或阅读时长时不显示对应的部分', () => {
    const wrapper = mount(PostCard, {
      props: { post: { ...post, publishedAt: null, readMinutes: 0 } },
      global: { stubs },
    })

    expect(wrapper.text()).not.toContain('分钟')
  })

  it('展示全部标签，无标签时回退为随笔', () => {
    const tagged = mount(PostCard, {
      props: { post: { ...post, featured: true, tags: ['前端工程', 'Vue', '设计'] } },
      global: { stubs },
    })
    expect(tagged.text()).toContain('置顶')
    expect(tagged.text()).toContain('前端工程')
    expect(tagged.text()).toContain('Vue')
    expect(tagged.text()).toContain('设计')
    expect(tagged.text()).not.toContain('+')

    const untagged = mount(PostCard, {
      props: { post: { ...post, tags: [] } },
      global: { stubs },
    })
    expect(untagged.text()).toContain('随笔')
  })
})
