import { http } from './http'
import type { PageResult } from './types'

/** 后台专栏详情中章节的状态，MISSING/DELETED 表示关联文章已失效。 */
export type AdminSeriesChapterState =
  | 'UNPUBLISHED'
  | 'PUBLISHED'
  | 'PUBLISHED_WITH_CHANGES'
  | 'MISSING'
  | 'DELETED'

/** 后台专栏列表中的一项。 */
export interface AdminSeriesItem {
  id: string
  name: string
  slug: string
  intro: string
  visible: boolean
  sortOrder: number
  chapterCount: number
  readableCount: number
}

/** 后台专栏详情中的章节。 */
export interface AdminSeriesChapter {
  id: string
  title: string
  slug: string
  state: AdminSeriesChapterState
  readable: boolean
}

/** 后台专栏编辑详情。 */
export interface AdminSeriesDetail {
  id: string
  name: string
  slug: string
  intro: string
  visible: boolean
  sortOrder: number
  postIds: string[]
  chapters: AdminSeriesChapter[]
}

/** 新建或更新专栏时的请求内容，postIds 为 null 表示保留现有章节。 */
export interface AdminSeriesInput {
  name: string
  slug: string
  intro: string
  visible: boolean
  sortOrder: number
  postIds: string[] | null
}

export function listAdminSeries(page: number, size: number): Promise<PageResult<AdminSeriesItem>> {
  return http.get<PageResult<AdminSeriesItem>>(`/api/admin/series?page=${page}&size=${size}`)
}

export function getAdminSeries(id: string): Promise<AdminSeriesDetail> {
  return http.get<AdminSeriesDetail>(`/api/admin/series/${id}`)
}

export function createAdminSeries(input: AdminSeriesInput): Promise<{ id: string }> {
  return http.post<{ id: string }>('/api/admin/series', input)
}

export async function updateAdminSeries(id: string, input: AdminSeriesInput): Promise<void> {
  await http.put<unknown>(`/api/admin/series/${id}`, input)
}
