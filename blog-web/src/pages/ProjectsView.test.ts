import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import ProjectsView from './ProjectsView.vue'
import { getPost, type PostDetail } from '../api/posts'
import type { ProjectItem } from '../data/projects'

vi.mock('../data/projects', () => ({ projects: [] }))
vi.mock('../api/posts', () => ({ getPost: vi.fn() }))

const getPostMock = vi.mocked(getPost)
const Stub = { render: () => null }

let wrapper: VueWrapper | null = null

function createTestRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/projects', name: 'projects', component: Stub },
      { path: '/posts/:slug', name: 'post', component: Stub },
    ],
  })
}

async function mountProjects(props: { items?: ProjectItem[] } = {}) {
  const router = createTestRouter()
  await router.push('/projects')
  await router.isReady()
  wrapper = mount(ProjectsView, {
    props,
    attachTo: document.body,
    global: { plugins: [router] },
  })
  await flushPromises()
  return wrapper
}

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

function makeProject(overrides: Partial<ProjectItem> = {}): ProjectItem {
  return {
    slug: 'demo-project',
    name: '示例项目',
    summary: '用于演示项目展示能力',
    stack: ['Vue', 'TypeScript'],
    ...overrides,
  }
}

function makeDetail(slug: string, title: string): PostDetail {
  return {
    id: `id-${slug}`,
    slug,
    title,
    excerpt: '摘要',
    readMinutes: 3,
    likes: 12,
    featured: false,
    publishedAt: '2026-12-01T08:00:00',
    tags: ['测试'],
    contentHtml: '<p>正文</p>',
    prev: null,
    next: null,
  }
}

describe('技术项目页', () => {
  beforeEach(() => {
    getPostMock.mockReset()
    wrapper?.unmount()
    wrapper = null
    document.body.innerHTML = ''
  })

  afterEach(() => {
    wrapper?.unmount()
    wrapper = null
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  it('默认正式数据为空时显示空提示，不显示卡片或占位，也不请求文章', async () => {
    const view = await mountProjects()

    expect(view.findAll('[data-project-card]')).toHaveLength(0)
    expect(view.find('[data-projects-empty]').exists()).toBe(true)
    expect(view.findAll('[data-related-loading]')).toHaveLength(0)
    expect(view.findAll('a')).toHaveLength(0)
    expect(getPostMock).not.toHaveBeenCalled()
  })

  it('传入空数组时不显示卡片或相关文章占位', async () => {
    const view = await mountProjects({ items: [] })

    expect(view.findAll('[data-project-card]')).toHaveLength(0)
    expect(view.findAll('[data-related-loading]')).toHaveLength(0)
    expect(getPostMock).not.toHaveBeenCalled()
  })

  it('展示单个项目的名称、用途和技术栈，缺少链接时隐藏操作区', async () => {
    const view = await mountProjects({
      items: [
        makeProject({
          name: '博客系统',
          summary: '记录与分享技术文章',
          stack: ['Java', 'Vue 3', 'MySQL'],
        }),
      ],
    })

    const cards = view.findAll('[data-project-card]')
    expect(cards).toHaveLength(1)
    expect(cards[0].attributes('data-project-card')).toBe('demo-project')
    expect(cards[0].find('h2').text()).toBe('博客系统')
    expect(cards[0].find('p').text()).toBe('记录与分享技术文章')
    const stacks = cards[0].findAll('[aria-label="技术栈"] li')
    expect(stacks.map((item) => item.text())).toEqual(['Java', 'Vue 3', 'MySQL'])
    expect(cards[0].find('[data-project-actions]').exists()).toBe(false)
    expect(cards[0].findAll('[data-project-link]')).toHaveLength(0)
    expect(cards[0].find('[data-project-related]').exists()).toBe(false)
    expect(getPostMock).not.toHaveBeenCalled()
  })

  it('多个项目按声明顺序展示', async () => {
    const view = await mountProjects({
      items: [
        makeProject({ slug: 'first', name: '第一个项目' }),
        makeProject({ slug: 'second', name: '第二个项目' }),
        makeProject({ slug: 'third', name: '第三个项目' }),
      ],
    })

    const cards = view.findAll('[data-project-card]')
    expect(cards.map((card) => card.attributes('data-project-card'))).toEqual([
      'first',
      'second',
      'third',
    ])
    expect(cards.map((card) => card.find('h2').text())).toEqual([
      '第一个项目',
      '第二个项目',
      '第三个项目',
    ])
  })

  it('合法 HTTP/HTTPS 外链使用新窗口并隔离来源页', async () => {
    const view = await mountProjects({
      items: [
        makeProject({
          slug: 'linked',
          repoUrl: ' https://github.com/example/repo ',
          demoUrl: 'http://localhost:4173/demo',
        }),
      ],
    })

    const repo = view.find('[data-project-link="repo"]')
    expect(repo.exists()).toBe(true)
    expect(repo.attributes('href')).toBe('https://github.com/example/repo')
    expect(repo.attributes('target')).toBe('_blank')
    expect(repo.attributes('rel')).toBe('noopener noreferrer')
    expect(repo.text()).toContain('源码仓库')

    const demo = view.find('[data-project-link="demo"]')
    expect(demo.exists()).toBe(true)
    expect(demo.attributes('href')).toBe('http://localhost:4173/demo')
    expect(demo.attributes('target')).toBe('_blank')
    expect(demo.attributes('rel')).toBe('noopener noreferrer')
    expect(demo.text()).toContain('在线演示')
  })

  it('缺少链接或 URL 非法时隐藏对应链接', async () => {
    const view = await mountProjects({
      items: [
        makeProject({ slug: 'missing', repoUrl: undefined, demoUrl: undefined }),
        makeProject({ slug: 'js', repoUrl: 'javascript:alert(1)', demoUrl: 'data:text/html,hi' }),
        makeProject({ slug: 'relative', repoUrl: '//example.com/repo', demoUrl: '/demo' }),
        makeProject({
          slug: 'mixed',
          repoUrl: 'ftp://example.com/repo',
          demoUrl: 'https://example.com/demo',
        }),
        makeProject({
          slug: 'repo-only',
          repoUrl: 'https://example.com/repo',
          demoUrl: 'https://',
        }),
      ],
    })

    const card = (slug: string) => view.find(`[data-project-card="${slug}"]`)
    expect(card('missing').findAll('[data-project-link]')).toHaveLength(0)
    expect(card('missing').find('[data-project-actions]').exists()).toBe(false)
    expect(card('js').findAll('[data-project-link]')).toHaveLength(0)
    expect(card('relative').findAll('[data-project-link]')).toHaveLength(0)
    expect(card('mixed').findAll('[data-project-link]')).toHaveLength(1)
    expect(card('mixed').find('[data-project-link="repo"]').exists()).toBe(false)
    expect(card('mixed').find('[data-project-link="demo"]').attributes('href')).toBe(
      'https://example.com/demo',
    )
    expect(card('repo-only').find('[data-project-link="repo"]').attributes('href')).toBe(
      'https://example.com/repo',
    )
    expect(card('repo-only').find('[data-project-link="demo"]').exists()).toBe(false)
  })

  it('相关文章去重并保持配置顺序，展示发布版标题与站内链接', async () => {
    getPostMock.mockImplementation((slug) =>
      Promise.resolve(makeDetail(slug, `发布版 ${slug}`)),
    )
    const view = await mountProjects({
      items: [
        makeProject({
          slug: 'with-related',
          relatedPostSlugs: ['second', 'first', 'second', ' first ', '', '   '],
        }),
      ],
    })

    expect(getPostMock.mock.calls.map(([slug]) => slug)).toEqual(['second', 'first'])
    const links = view.findAll('[data-related-slug]')
    expect(links.map((link) => link.attributes('data-related-slug'))).toEqual(['second', 'first'])
    expect(links.map((link) => link.text())).toEqual(['发布版 second', '发布版 first'])
    expect(links.map((link) => link.attributes('href'))).toEqual(['/posts/second', '/posts/first'])
    expect(view.find('[data-project-related]').text()).toContain('相关文章')
  })

  it('多个项目引用同一篇文章时只请求一次并共享标题', async () => {
    getPostMock.mockResolvedValueOnce(makeDetail('shared', '共享文章发布标题'))
    const view = await mountProjects({
      items: [
        makeProject({ slug: 'a', name: '项目 A', relatedPostSlugs: ['shared', 'shared'] }),
        makeProject({ slug: 'b', name: '项目 B', relatedPostSlugs: ['shared'] }),
      ],
    })

    expect(getPostMock).toHaveBeenCalledTimes(1)
    expect(getPostMock).toHaveBeenCalledWith('shared')
    const links = view.findAll('[data-related-slug="shared"]')
    expect(links).toHaveLength(2)
    for (const link of links) {
      expect(link.text()).toBe('共享文章发布标题')
      expect(link.attributes('href')).toBe('/posts/shared')
    }

    await view.setProps({
      items: [makeProject({ slug: 'c', name: '项目 C', relatedPostSlugs: ['shared'] })],
    })
    await flushPromises()

    expect(getPostMock).toHaveBeenCalledTimes(1)
    const cached = view.find('[data-related-slug="shared"]')
    expect(cached.exists()).toBe(true)
    expect(cached.text()).toBe('共享文章发布标题')
  })

  it('相关文章未命中或请求失败时不显示占位或内部 ID，且不影响项目主体', async () => {
    getPostMock.mockImplementation((slug) => {
      if (slug === 'ok') {
        return Promise.resolve(makeDetail('ok', '可读文章'))
      }
      return Promise.reject(new Error('文章不可读'))
    })
    const view = await mountProjects({
      items: [
        makeProject({
          slug: 'main',
          name: '主体项目',
          summary: '主体项目仍然完整展示',
          stack: ['Vue', 'Vitest'],
          relatedPostSlugs: ['ok', 'missing', 'failed'],
        }),
        makeProject({
          slug: 'all-missing',
          name: '全部失效项目',
          relatedPostSlugs: ['missing-2'],
        }),
      ],
    })

    expect(getPostMock).toHaveBeenCalledTimes(4)
    const main = view.find('[data-project-card="main"]')
    expect(main.text()).toContain('主体项目')
    expect(main.text()).toContain('主体项目仍然完整展示')
    expect(main.text()).toContain('Vue')
    expect(main.text()).toContain('Vitest')
    const links = main.findAll('[data-related-slug]')
    expect(links).toHaveLength(1)
    expect(links[0].text()).toBe('可读文章')
    expect(links[0].attributes('href')).toBe('/posts/ok')
    expect(main.findAll('[data-related-loading]')).toHaveLength(0)
    expect(view.text()).not.toContain('missing')
    expect(view.text()).not.toContain('failed')
    expect(view.text()).not.toContain('id-ok')

    const allMissing = view.find('[data-project-card="all-missing"]')
    expect(allMissing.text()).toContain('全部失效项目')
    expect(allMissing.find('[data-project-related]').exists()).toBe(false)
    expect(allMissing.findAll('[data-related-loading]')).toHaveLength(0)
  })

  it('相关文章加载中只显示轻量占位，不阻塞项目主体', async () => {
    const pending = deferred<PostDetail>()
    getPostMock.mockReturnValue(pending.promise)
    const view = await mountProjects({
      items: [makeProject({ name: '加载中的项目', relatedPostSlugs: ['slow'] })],
    })

    const loadingCard = view.find('[data-project-card]')
    expect(loadingCard.exists()).toBe(true)
    expect(loadingCard.text()).toContain('加载中的项目')
    expect(loadingCard.text()).toContain('用于演示项目展示能力')
    expect(loadingCard.find('[data-related-loading]').exists()).toBe(true)
    expect(loadingCard.findAll('[data-related-slug]')).toHaveLength(0)
    expect(getPostMock).toHaveBeenCalledWith('slow')

    pending.resolve(makeDetail('slow', '成功返回的标题'))
    await flushPromises()

    const loadedCard = view.find('[data-project-card]')
    expect(loadedCard.find('[data-related-loading]').exists()).toBe(false)
    const link = loadedCard.find('[data-related-slug="slow"]')
    expect(link.exists()).toBe(true)
    expect(link.text()).toBe('成功返回的标题')
    expect(link.attributes('href')).toBe('/posts/slow')
  })

  it('切换 props 后旧请求迟到返回不覆盖新项目的相关文章', async () => {
    const first = deferred<PostDetail>()
    const second = deferred<PostDetail>()
    getPostMock.mockImplementation((slug) => (slug === 'old-post' ? first.promise : second.promise))

    const view = await mountProjects({
      items: [
        makeProject({ slug: 'first-project', name: '旧项目', relatedPostSlugs: ['old-post'] }),
      ],
    })
    expect(getPostMock).toHaveBeenCalledWith('old-post')
    expect(view.find('[data-related-loading]').exists()).toBe(true)

    await view.setProps({
      items: [
        makeProject({ slug: 'second-project', name: '新项目', relatedPostSlugs: ['new-post'] }),
      ],
    })
    await flushPromises()
    expect(getPostMock).toHaveBeenCalledWith('new-post')
    expect(view.findAll('[data-project-card]')).toHaveLength(1)
    expect(view.text()).toContain('新项目')
    expect(view.text()).not.toContain('旧项目')

    second.resolve(makeDetail('new-post', '新文章标题'))
    await flushPromises()
    expect(view.findAll('[data-related-slug]').map((link) => link.text())).toEqual(['新文章标题'])

    first.resolve(makeDetail('old-post', '旧文章标题'))
    await flushPromises()
    expect(view.text()).toContain('新项目')
    expect(view.text()).not.toContain('旧项目')
    expect(view.findAll('[data-related-slug]').map((link) => link.text())).toEqual(['新文章标题'])
    expect(view.find('[data-related-slug="old-post"]').exists()).toBe(false)
  })

  it('组件卸载后忽略迟到响应与失败，不产生警告或未处理异常', async () => {
    const pending = deferred<PostDetail>()
    const failed = deferred<PostDetail>()
    getPostMock.mockImplementation((slug) =>
      slug === 'late' ? pending.promise : failed.promise,
    )
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})

    const view = await mountProjects({
      items: [makeProject({ slug: 'a', relatedPostSlugs: ['late', 'late-fail'] })],
    })
    view.unmount()
    wrapper = null

    pending.resolve(makeDetail('late', '迟到文章'))
    failed.reject(new Error('网络失败'))
    await flushPromises()

    expect(warn).not.toHaveBeenCalled()
    expect(error).not.toHaveBeenCalled()
  })

  it('长名称、技术栈与操作区具备换行布局类名，DOM 结构适合窄屏', async () => {
    getPostMock.mockResolvedValueOnce(
      makeDetail('long-post', '一个非常长的相关文章发布标题用于检查换行与截断'),
    )
    const longName = '一个特别特别长的项目名称用来验证在窄屏下可以自然换行而不会撑出横向滚动条'
    const view = await mountProjects({
      items: [
        makeProject({
          slug: 'long',
          name: longName,
          summary: '这是一段足够长的一句话项目用途说明，用于验证移动端布局能够自动换行。',
          stack: ['Vue 3', 'TypeScript', '一个特别特别长的技术栈名称 without spaces to break'],
          repoUrl: 'https://github.com/example/long-project',
          demoUrl: 'https://example.com/demo',
          relatedPostSlugs: ['long-post'],
        }),
      ],
    })

    expect(view.classes()).toContain('view-enter')
    expect(view.classes()).toContain('min-w-0')
    const card = view.find('[data-project-card="long"]')
    expect(card.exists()).toBe(true)
    expect(card.classes()).toContain('min-w-0')

    const title = card.find('h2')
    expect(title.text()).toBe(longName)
    expect(title.classes()).toContain('break-words')
    const summary = card.find('p')
    expect(summary.classes()).toContain('break-words')

    const stackList = card.find('[aria-label="技术栈"]')
    expect(stackList.element.tagName).toBe('UL')
    expect(stackList.classes()).toContain('flex-wrap')
    const stackItems = stackList.findAll('li')
    expect(stackItems).toHaveLength(3)
    for (const item of stackItems) {
      expect(item.classes()).toContain('break-words')
      expect(item.classes()).toContain('max-w-full')
    }

    const actions = card.find('[data-project-actions]')
    expect(actions.classes()).toContain('flex-wrap')
    expect(actions.findAll('a')).toHaveLength(2)

    const relatedLink = card.find('[data-related-slug="long-post"]')
    expect(relatedLink.exists()).toBe(true)
    expect(relatedLink.classes()).toContain('break-words')
    expect(relatedLink.classes()).toContain('max-w-full')
  })
})
