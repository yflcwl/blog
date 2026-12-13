import { http } from './http'

/** 文章在后台列表中的状态。 */
export type PostState = 'UNPUBLISHED' | 'PUBLISHED' | 'PUBLISHED_WITH_CHANGES'

/** 后台文章列表中的一项。 */
export interface AdminPostItem {
  id: string
  title: string
  slug: string
  state: PostState
  featured: boolean
  publishedAt: string | null
  updatedAt: string | null
}

/** 读取到的工作副本。 */
export interface DraftResponse {
  postId: string
  title: string
  slug: string
  excerpt: string
  contentMd: string
  categoryId: string
  tags: string
  featured: boolean
  updatedAt: string | null
}

/** 保存工作副本时的请求内容。 */
export interface DraftRequest {
  title: string
  slug: string
  excerpt: string
  contentMd: string
  categoryId: string
  tags: string
  featured: boolean
}

/** 分页结果。 */
export interface PageResult<T> {
  list: T[]
  page: number
  size: number
  total: number
}

/** 新建资源后返回的编号。 */
export interface IdResponse {
  id: string
}

export function createPost(title: string) {
  return http.post<IdResponse>('/api/admin/posts', { title })
}

export function listPosts(page: number, size: number) {
  return http.get<PageResult<AdminPostItem>>(`/api/admin/posts?page=${page}&size=${size}`)
}

export function getDraft(postId: string) {
  return http.get<DraftResponse>(`/api/admin/posts/${postId}/draft`)
}

export function saveDraft(postId: string, draft: DraftRequest) {
  return http.put<DraftResponse>(`/api/admin/posts/${postId}/draft`, draft)
}

export function publishPost(postId: string) {
  return http.post<void>(`/api/admin/posts/${postId}/publish`)
}

export function deletePost(postId: string) {
  return http.delete<void>(`/api/admin/posts/${postId}`)
}

/** 分类。 */
export interface AdminCategoryItem {
  id: string
  name: string
  slug: string
  sort: number
}

/** 新建或修改分类时的请求内容。 */
export interface CategoryRequest {
  name: string
  slug: string
  sort: number
}

export function listCategories() {
  return http.get<AdminCategoryItem[]>('/api/admin/categories')
}

export function createCategory(request: CategoryRequest) {
  return http.post<IdResponse>('/api/admin/categories', request)
}

export function updateCategory(id: string, request: CategoryRequest) {
  return http.put<void>(`/api/admin/categories/${id}`, request)
}

export function deleteCategory(id: string) {
  return http.delete<void>(`/api/admin/categories/${id}`)
}
