import { http } from './http'

/** 文章列表中的一项。编号和分类编号是字符串，因为雪花编号超出了 JavaScript 能精确表示的整数范围。 */
export interface PostSummary {
  id: string
  slug: string
  title: string
  excerpt: string
  categoryName: string | null
  readMinutes: number
  likes: number
  featured: boolean
  publishedAt: string | null
  tags: string[]
}

/** 上一篇、下一篇和归档中使用的文章简要信息。 */
export interface PostBrief {
  id: string
  slug: string
  title: string
  publishedAt: string | null
}

export interface PostDetail extends PostSummary {
  contentHtml: string
  prev: PostBrief | null
  next: PostBrief | null
}

export interface PageResult<T> {
  list: T[]
  page: number
  size: number
  total: number
}

export interface LikeResult {
  liked: boolean
  likes: number
}

export interface PostFilters {
  page: number
  /** 分类的地址名。 */
  category?: string
  /** 标签名称。 */
  tag?: string
}

/** 列表每页的文章数，与接口的默认值相同。 */
export const PAGE_SIZE = 10

export function getPosts(filters: PostFilters) {
  const query = new URLSearchParams({ page: String(filters.page), size: String(PAGE_SIZE) })
  if (filters.category) {
    query.set('category', filters.category)
  }
  if (filters.tag) {
    query.set('tag', filters.tag)
  }
  return http.get<PageResult<PostSummary>>(`/api/posts?${query}`)
}

export function getPost(slug: string) {
  return http.get<PostDetail>(`/api/posts/${encodeURIComponent(slug)}`)
}

/** 点赞或取消点赞，由接口根据浏览器标识判断是哪一种。 */
export function toggleLike(postId: string, clientId: string) {
  return http.post<LikeResult>(`/api/posts/${postId}/like`, { clientId })
}
