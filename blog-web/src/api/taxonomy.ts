import { http } from './http'

export interface CategoryItem {
  id: string
  name: string
  slug: string
  sort: number
}

export interface TagItem {
  id: string
  name: string
  count: number
}

export function getCategories() {
  return http.get<CategoryItem[]>('/api/categories')
}

export function getTags() {
  return http.get<TagItem[]>('/api/tags')
}
