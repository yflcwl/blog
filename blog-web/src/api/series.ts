import { http } from './http'

/** 公开专栏列表中的一项。章节数只统计当前可读的已发布文章。 */
export interface SeriesSummary {
  id: string
  name: string
  slug: string
  intro: string
  chapterCount: number
}

/** 专栏目录中的一章。 */
export interface SeriesChapter {
  id: string
  slug: string
  title: string
}

/** 公开专栏详情和按实际阅读顺序排列的可读章节。 */
export interface SeriesDetail {
  name: string
  slug: string
  intro: string
  chapterCount: number
  chapters: SeriesChapter[]
}

export function getSeriesList() {
  return http.get<SeriesSummary[]>('/api/series')
}

export function getSeriesDetail(slug: string) {
  return http.get<SeriesDetail>(`/api/series/${encodeURIComponent(slug)}`)
}
