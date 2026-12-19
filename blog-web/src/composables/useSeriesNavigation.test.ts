import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, nextTick, ref } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../api/http'
import { getSeriesDetail, type SeriesChapter, type SeriesDetail } from '../api/series'
import {
  seriesChapterLink,
  seriesDirectoryLink,
  useSeriesNavigation,
} from './useSeriesNavigation'

vi.mock('../api/series', () => ({
  getSeriesDetail: vi.fn(),
}))

const getSeriesDetailMock = vi.mocked(getSeriesDetail)

let wrappers: VueWrapper[] = []

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

function chapter(id: string, slug: string, title: string): SeriesChapter {
  return { id, slug, title }
}

function detail(slug: string, chapters: SeriesChapter[]): SeriesDetail {
  return {
    name: `${slug} 专栏`,
    slug,
    intro: `${slug} 简介`,
    chapterCount: chapters.length,
    chapters,
  }
}

function mountNavigation(initial: { slug?: string | null; postId?: string | null } = {}) {
  const seriesSlug = ref<string | null | undefined>(initial.slug ?? null)
  const postId = ref<string | null | undefined>(initial.postId ?? null)
  let nav: ReturnType<typeof useSeriesNavigation> | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        nav = useSeriesNavigation(seriesSlug, postId)
        return () => h('div')
      },
    }),
  )
  wrappers.push(wrapper)
  return { seriesSlug, postId, nav: nav! }
}

const threeChapters = [
  chapter('p1', 'one', '第一章'),
  chapter('p2', 'two', '第二章'),
  chapter('p3', 'three', '第三章'),
]

describe('文章专栏上下文', () => {
  beforeEach(() => {
    getSeriesDetailMock.mockReset()
  })

  afterEach(() => {
    for (const wrapper of wrappers) {
      wrapper.unmount()
    }
    wrappers = []
  })

  it('没有专栏参数时不请求接口，保持空闲状态', async () => {
    const { seriesSlug, nav } = mountNavigation({ slug: null, postId: 'p1' })
    await flushPromises()

    expect(getSeriesDetailMock).not.toHaveBeenCalled()
    expect(nav.status.value).toBe('idle')
    expect(nav.valid.value).toBe(false)
    expect(nav.loading.value).toBe(false)
    expect(nav.series.value).toBeNull()
    expect(nav.prev.value).toBeNull()
    expect(nav.next.value).toBeNull()
    expect(nav.goDirectory.value).toBe('')

    seriesSlug.value = '   '
    await flushPromises()
    expect(getSeriesDetailMock).not.toHaveBeenCalled()
    expect(nav.status.value).toBe('idle')
  })

  it('定位中间文章并生成目录、章节与前后篇链接', async () => {
    getSeriesDetailMock.mockResolvedValue(detail('java-concurrency', threeChapters))
    const { nav } = mountNavigation({ slug: 'java-concurrency', postId: 'p2' })

    expect(getSeriesDetailMock).toHaveBeenCalledWith('java-concurrency')
    expect(nav.loading.value).toBe(true)
    await flushPromises()

    expect(nav.status.value).toBe('valid')
    expect(nav.valid.value).toBe(true)
    expect(nav.loading.value).toBe(false)
    expect(nav.error.value).toBeNull()
    expect(nav.series.value?.name).toBe('java-concurrency 专栏')
    expect(nav.currentIndex.value).toBe(1)
    expect(nav.currentChapter.value?.id).toBe('p2')
    expect(nav.prev.value?.id).toBe('p1')
    expect(nav.next.value?.id).toBe('p3')
    expect(nav.isOnlyChapter.value).toBe(false)
    expect(nav.goDirectory.value).toBe('/series/java-concurrency')
    expect(nav.prevLink.value).toBe('/posts/one?series=java-concurrency')
    expect(nav.nextLink.value).toBe('/posts/three?series=java-concurrency')
    expect(nav.chapterLink({ slug: 'three' })).toBe('/posts/three?series=java-concurrency')
  })

  it('首章隐藏上一章，末章隐藏下一章，单章只保留目录', async () => {
    getSeriesDetailMock.mockImplementation((slug) =>
      Promise.resolve(
        slug === 'single'
          ? detail('single', [chapter('p1', 'only', '唯一一章')])
          : detail('multi', threeChapters),
      ),
    )

    const first = mountNavigation({ slug: 'multi', postId: 'p1' })
    const last = mountNavigation({ slug: 'multi', postId: 'p3' })
    const only = mountNavigation({ slug: 'single', postId: 'p1' })
    await flushPromises()

    expect(first.nav.valid.value).toBe(true)
    expect(first.nav.currentIndex.value).toBe(0)
    expect(first.nav.prev.value).toBeNull()
    expect(first.nav.prevLink.value).toBeNull()
    expect(first.nav.next.value?.id).toBe('p2')
    expect(first.nav.nextLink.value).toBe('/posts/two?series=multi')
    expect(first.nav.isOnlyChapter.value).toBe(false)

    expect(last.nav.valid.value).toBe(true)
    expect(last.nav.currentIndex.value).toBe(2)
    expect(last.nav.prev.value?.id).toBe('p2')
    expect(last.nav.prevLink.value).toBe('/posts/two?series=multi')
    expect(last.nav.next.value).toBeNull()
    expect(last.nav.nextLink.value).toBeNull()

    expect(only.nav.valid.value).toBe(true)
    expect(only.nav.isOnlyChapter.value).toBe(true)
    expect(only.nav.currentIndex.value).toBe(0)
    expect(only.nav.prev.value).toBeNull()
    expect(only.nav.next.value).toBeNull()
    expect(only.nav.prevLink.value).toBeNull()
    expect(only.nav.nextLink.value).toBeNull()
    expect(only.nav.goDirectory.value).toBe('/series/single')
  })

  it('链接工具对专栏标识和章节标识进行 URL 编码', () => {
    expect(seriesDirectoryLink('java 并发')).toBe('/series/java%20%E5%B9%B6%E5%8F%91')
    expect(seriesChapterLink('a/b', 'java 并发')).toBe(
      '/posts/a%2Fb?series=java%20%E5%B9%B6%E5%8F%91',
    )
  })

  it('切换专栏时立即清理上下文，先返回的新响应不被迟到的旧响应覆盖', async () => {
    const first = deferred<SeriesDetail>()
    const second = deferred<SeriesDetail>()
    getSeriesDetailMock.mockImplementation((slug) => (slug === 'a' ? first.promise : second.promise))
    const { seriesSlug, nav } = mountNavigation({ slug: 'a', postId: 'p1' })

    seriesSlug.value = 'b'
    expect(nav.valid.value).toBe(false)
    expect(nav.series.value).toBeNull()
    expect(nav.prev.value).toBeNull()
    expect(nav.next.value).toBeNull()
    expect(nav.loading.value).toBe(true)

    await nextTick()
    expect(getSeriesDetailMock).toHaveBeenLastCalledWith('b')

    second.resolve(detail('b', [chapter('p1', 'b-one', 'B 第一章')]))
    await flushPromises()
    expect(nav.valid.value).toBe(true)
    expect(nav.series.value?.slug).toBe('b')
    expect(nav.currentChapter.value?.title).toBe('B 第一章')

    first.resolve(detail('a', [chapter('p1', 'a-one', 'A 第一章'), chapter('p2', 'a-two', 'A 第二章')]))
    await flushPromises()
    expect(nav.valid.value).toBe(true)
    expect(nav.series.value?.slug).toBe('b')
    expect(nav.currentChapter.value?.title).toBe('B 第一章')
    expect(nav.next.value).toBeNull()
  })

  it('同一篇文章切换专栏参数（postId 不变）时重新请求并更新上下文', async () => {
    getSeriesDetailMock
      .mockResolvedValueOnce(detail('a', [chapter('p1', 'a-one', 'A 第一章')]))
      .mockResolvedValueOnce(
        detail('b', [chapter('p0', 'b-zero', 'B 序章'), chapter('p1', 'b-one', 'B 第一章')]),
      )
    const { seriesSlug, nav } = mountNavigation({ slug: 'a', postId: 'p1' })
    await flushPromises()
    expect(nav.valid.value).toBe(true)
    expect(nav.series.value?.slug).toBe('a')

    seriesSlug.value = 'b'
    expect(nav.valid.value).toBe(false)
    expect(nav.series.value).toBeNull()
    await flushPromises()

    expect(getSeriesDetailMock).toHaveBeenCalledTimes(2)
    expect(getSeriesDetailMock).toHaveBeenLastCalledWith('b')
    expect(nav.valid.value).toBe(true)
    expect(nav.series.value?.slug).toBe('b')
    expect(nav.currentIndex.value).toBe(1)
    expect(nav.prev.value?.title).toBe('B 序章')
    expect(nav.prevLink.value).toBe('/posts/b-zero?series=b')
  })

  it('切换文章编号时立即清理旧上下文', async () => {
    const next = deferred<SeriesDetail>()
    getSeriesDetailMock
      .mockResolvedValueOnce(detail('java', threeChapters))
      .mockReturnValueOnce(next.promise)
    const { postId, nav } = mountNavigation({ slug: 'java', postId: 'p2' })
    await flushPromises()
    expect(nav.valid.value).toBe(true)
    expect(nav.next.value?.id).toBe('p3')

    postId.value = 'p3'
    expect(nav.valid.value).toBe(false)
    expect(nav.series.value).toBeNull()
    expect(nav.prev.value).toBeNull()
    expect(nav.next.value).toBeNull()
    expect(nav.currentIndex.value).toBe(-1)
    expect(nav.loading.value).toBe(true)

    await nextTick()
    expect(getSeriesDetailMock).toHaveBeenCalledTimes(2)
    next.resolve(detail('java', threeChapters))
    await flushPromises()
    expect(nav.valid.value).toBe(true)
    expect(nav.currentIndex.value).toBe(2)
    expect(nav.prev.value?.id).toBe('p2')
    expect(nav.next.value).toBeNull()
  })

  it('切换文章编号时迟到的旧文章响应不会覆盖新文章上下文', async () => {
    const first = deferred<SeriesDetail>()
    const second = deferred<SeriesDetail>()
    getSeriesDetailMock.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise)
    const { postId, nav } = mountNavigation({ slug: 'java', postId: 'p1' })

    postId.value = 'p2'
    await nextTick()
    expect(getSeriesDetailMock).toHaveBeenCalledTimes(2)

    second.resolve(detail('java', threeChapters))
    await flushPromises()
    expect(nav.valid.value).toBe(true)
    expect(nav.currentChapter.value?.id).toBe('p2')
    expect(nav.prev.value?.id).toBe('p1')

    first.resolve(detail('java', threeChapters))
    await flushPromises()
    expect(nav.currentChapter.value?.id).toBe('p2')
  })

  it('网络失败时回退为无效且不抛出异常', async () => {
    getSeriesDetailMock.mockRejectedValue(new ApiError(-1, '网络连接失败', 0))
    const { nav } = mountNavigation({ slug: 'java', postId: 'p1' })
    await flushPromises()

    expect(nav.status.value).toBe('invalid')
    expect(nav.valid.value).toBe(false)
    expect(nav.loading.value).toBe(false)
    expect(nav.error.value?.message).toBe('网络连接失败')
    expect(nav.series.value).toBeNull()
    expect(nav.prev.value).toBeNull()
    expect(nav.next.value).toBeNull()
  })

  it('专栏隐藏或不存在（404）时回退为无效', async () => {
    getSeriesDetailMock
      .mockRejectedValueOnce(new ApiError(3000, '专栏不存在', 404))
      .mockRejectedValueOnce(new ApiError(3000, '专栏不存在', 404))

    const first = mountNavigation({ slug: 'hidden', postId: 'p1' })
    const second = mountNavigation({ slug: 'missing', postId: 'p1' })
    await flushPromises()

    expect(first.nav.status.value).toBe('invalid')
    expect(first.nav.valid.value).toBe(false)
    expect(first.nav.series.value).toBeNull()
    expect(second.nav.status.value).toBe('invalid')
    expect(second.nav.valid.value).toBe(false)
    expect(second.nav.error.value?.status).toBe(404)
  })

  it('当前文章不在专栏目录中时回退为无效', async () => {
    getSeriesDetailMock.mockResolvedValue(detail('java', threeChapters))
    const { nav } = mountNavigation({ slug: 'java', postId: 'p9' })
    await flushPromises()

    expect(nav.status.value).toBe('invalid')
    expect(nav.valid.value).toBe(false)
    expect(nav.series.value).toBeNull()
    expect(nav.currentIndex.value).toBe(-1)
    expect(nav.prev.value).toBeNull()
    expect(nav.next.value).toBeNull()
    expect(nav.goDirectory.value).toBe('')
  })

  it('文章编号缺失时不请求接口并回退为无效', async () => {
    const { nav } = mountNavigation({ slug: 'java', postId: null })
    await flushPromises()

    expect(getSeriesDetailMock).not.toHaveBeenCalled()
    expect(nav.status.value).toBe('invalid')
    expect(nav.valid.value).toBe(false)
  })

  it('移除专栏参数后清理已显示的导航并回到空闲状态', async () => {
    getSeriesDetailMock.mockResolvedValue(detail('java', threeChapters))
    const { seriesSlug, nav } = mountNavigation({ slug: 'java', postId: 'p2' })
    await flushPromises()
    expect(nav.valid.value).toBe(true)

    seriesSlug.value = null
    expect(nav.valid.value).toBe(false)
    expect(nav.series.value).toBeNull()
    expect(nav.prev.value).toBeNull()
    expect(nav.next.value).toBeNull()
    await flushPromises()

    expect(nav.status.value).toBe('idle')
    expect(getSeriesDetailMock).toHaveBeenCalledTimes(1)
  })

  it('组件卸载后迟到的响应不会再更新状态', async () => {
    const pending = deferred<SeriesDetail>()
    getSeriesDetailMock.mockReturnValue(pending.promise)
    const { nav } = mountNavigation({ slug: 'java', postId: 'p1' })
    expect(nav.loading.value).toBe(true)

    wrappers[0].unmount()
    document.body.innerHTML = ''
    pending.resolve(detail('java', threeChapters))
    await flushPromises()

    expect(nav.valid.value).toBe(false)
    expect(nav.series.value).toBeNull()
  })
})
