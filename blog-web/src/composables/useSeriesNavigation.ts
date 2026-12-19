import {
  computed,
  onScopeDispose,
  ref,
  shallowRef,
  toValue,
  watch,
  type ComputedRef,
  type MaybeRefOrGetter,
} from 'vue'
import { ApiError } from '../api/http'
import { getSeriesDetail, type SeriesChapter, type SeriesDetail } from '../api/series'

export type SeriesNavigationStatus = 'idle' | 'loading' | 'valid' | 'invalid'

/** 专栏目录地址。 */
export function seriesDirectoryLink(seriesSlug: string): string {
  return `/series/${encodeURIComponent(seriesSlug)}`
}

/** 专栏章节地址：进入文章时在查询参数中保留所属专栏。 */
export function seriesChapterLink(chapterSlug: string, seriesSlug: string): string {
  return `/posts/${encodeURIComponent(chapterSlug)}?series=${encodeURIComponent(seriesSlug)}`
}

/** 专栏上下文需要输入的当前文章编号。 */
function readText(value: string | null | undefined): string {
  return typeof value === 'string' ? value.trim() : ''
}

function toApiError(cause: unknown): ApiError {
  return cause instanceof ApiError
    ? cause
    : new ApiError(-1, cause instanceof Error ? cause.message : '请求失败', 0)
}

export interface SeriesNavigation {
  /** 当前专栏上下文状态。没有专栏参数时为 idle。 */
  status: ComputedRef<SeriesNavigationStatus>
  valid: ComputedRef<boolean>
  loading: ComputedRef<boolean>
  error: ComputedRef<ApiError | null>
  series: ComputedRef<SeriesDetail | null>
  currentIndex: ComputedRef<number>
  currentChapter: ComputedRef<SeriesChapter | null>
  prev: ComputedRef<SeriesChapter | null>
  next: ComputedRef<SeriesChapter | null>
  prevLink: ComputedRef<string | null>
  nextLink: ComputedRef<string | null>
  isOnlyChapter: ComputedRef<boolean>
  goDirectory: ComputedRef<string>
  chapterLink: (chapter: Pick<SeriesChapter, 'slug'>) => string
}

/**
 * 根据地址中的专栏标识和当前文章编号，定位文章在公开专栏目录中的位置。
 * 只有专栏详情成功返回且包含当前文章时才 valid；其余情况均不显示专栏导航。
 */
export function useSeriesNavigation(
  seriesSlug: MaybeRefOrGetter<string | null | undefined>,
  postId: MaybeRefOrGetter<string | null | undefined>,
): SeriesNavigation {
  const context = computed(() => {
    const slug = readText(toValue(seriesSlug))
    const id = readText(toValue(postId))
    return { slug, id, key: `${slug}\u0000${id}` }
  })

  const rawStatus = ref<SeriesNavigationStatus>('idle')
  const rawError = shallowRef<ApiError | null>(null)
  const rawDetail = shallowRef<SeriesDetail | null>(null)
  const rawIndex = ref(-1)
  const stateKey = ref('')

  let request = 0
  let disposed = false

  // 输入变化后、监听回调执行前也立即隐藏旧上下文，避免短暂残留上一篇专栏导航。
  const status = computed<SeriesNavigationStatus>(() => {
    if (stateKey.value === context.value.key) {
      return rawStatus.value
    }
    if (!context.value.slug) {
      return 'idle'
    }
    return context.value.id ? 'loading' : 'invalid'
  })
  const error = computed(() => (stateKey.value === context.value.key ? rawError.value : null))
  const valid = computed(() => status.value === 'valid')
  const loading = computed(() => status.value === 'loading')

  const series = computed(() => (valid.value ? rawDetail.value : null))
  const currentIndex = computed(() => (valid.value ? rawIndex.value : -1))
  const currentChapter = computed(() => {
    const detail = series.value
    const index = currentIndex.value
    return detail && index >= 0 ? (detail.chapters[index] ?? null) : null
  })
  const prev = computed(() => {
    const detail = series.value
    const index = currentIndex.value
    return detail && index > 0 ? (detail.chapters[index - 1] ?? null) : null
  })
  const next = computed(() => {
    const detail = series.value
    const index = currentIndex.value
    return detail && index >= 0 && index < detail.chapters.length - 1
      ? (detail.chapters[index + 1] ?? null)
      : null
  })
  const isOnlyChapter = computed(() => !!series.value && series.value.chapters.length === 1)
  const goDirectory = computed(() => {
    const detail = series.value
    return detail ? seriesDirectoryLink(detail.slug) : ''
  })
  const prevLink = computed(() => {
    const detail = series.value
    const chapter = prev.value
    return detail && chapter ? seriesChapterLink(chapter.slug, detail.slug) : null
  })
  const nextLink = computed(() => {
    const detail = series.value
    const chapter = next.value
    return detail && chapter ? seriesChapterLink(chapter.slug, detail.slug) : null
  })

  function chapterLink(chapter: Pick<SeriesChapter, 'slug'>): string {
    const detail = series.value
    return detail ? seriesChapterLink(chapter.slug, detail.slug) : ''
  }

  async function run() {
    const current = ++request
    const { slug, id, key } = context.value
    stateKey.value = key
    rawDetail.value = null
    rawError.value = null
    rawIndex.value = -1

    if (!slug) {
      rawStatus.value = 'idle'
      return
    }
    if (!id) {
      rawStatus.value = 'invalid'
      return
    }

    rawStatus.value = 'loading'
    try {
      const detail = await getSeriesDetail(slug)
      if (disposed || current !== request || context.value.key !== key) {
        return
      }
      const index = detail.chapters.findIndex((chapter) => chapter.id === id)
      if (index < 0) {
        rawStatus.value = 'invalid'
        return
      }
      rawDetail.value = detail
      rawIndex.value = index
      rawStatus.value = 'valid'
    } catch (cause) {
      if (disposed || current !== request || context.value.key !== key) {
        return
      }
      rawError.value = toApiError(cause)
      rawStatus.value = 'invalid'
    }
  }

  watch(
    () => context.value.key,
    () => {
      void run()
    },
    { immediate: true },
  )

  onScopeDispose(() => {
    disposed = true
    request++
  })

  return {
    status,
    valid,
    loading,
    error,
    series,
    currentIndex,
    currentChapter,
    prev,
    next,
    prevLink,
    nextLink,
    isOnlyChapter,
    goDirectory,
    chapterLink,
  }
}
