import { http } from './http'
import type { PageResult } from './types'

/** 后台评论列表中的一项。postReadable 为 false 时 postSlug 为 null。 */
export interface AdminCommentItem {
  id: string
  postId: string
  postTitle: string
  postSlug: string | null
  nickname: string
  content: string
  createdAt: string
  visible: boolean
  postReadable: boolean
}

/** 后台评论列表的可选筛选条件。 */
export interface AdminCommentFilter {
  postId?: string
  visible?: boolean
}

export function listAdminComments(
  page: number,
  size: number,
  filter: AdminCommentFilter = {},
): Promise<PageResult<AdminCommentItem>> {
  const params = [`page=${page}`, `size=${size}`]
  if (filter.postId !== undefined) {
    params.push(`postId=${encodeURIComponent(filter.postId)}`)
  }
  if (filter.visible !== undefined) {
    params.push(`visible=${filter.visible}`)
  }
  return http.get<PageResult<AdminCommentItem>>(`/api/admin/comments?${params.join('&')}`)
}

export async function updateCommentVisibility(id: string, visible: boolean): Promise<void> {
  await http.put<null>(`/api/admin/comments/${id}/visibility`, { visible })
}
