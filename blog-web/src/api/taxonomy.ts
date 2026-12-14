import { http } from './http'

export interface TagItem {
  id: string
  name: string
  count: number
}

export function getTags() {
  return http.get<TagItem[]>('/api/tags')
}
