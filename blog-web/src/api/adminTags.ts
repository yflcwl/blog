import { http } from './http'
import type { TagItem } from './taxonomy'

/** 后台标签列表中的一项，与公开标签项结构一致。 */
export type AdminTagItem = TagItem

export function listAdminTags(): Promise<AdminTagItem[]> {
  return http.get<AdminTagItem[]>('/api/admin/tags')
}

export function createTag(name: string): Promise<{ id: string }> {
  return http.post<{ id: string }>('/api/admin/tags', { name })
}

export async function renameTag(id: string, name: string): Promise<void> {
  await http.put<null>(`/api/admin/tags/${id}`, { name })
}

export async function deleteTag(id: string): Promise<void> {
  await http.delete<null>(`/api/admin/tags/${id}`)
}
