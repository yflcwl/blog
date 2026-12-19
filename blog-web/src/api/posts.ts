import { http, request } from './http'
import type { PageResult } from './types'

/** 文章列表中的一项。编号是字符串，因为雪花编号超出了 JavaScript 能精确表示的整数范围。 */
export interface PostSummary {
  id: string
  slug: string
  title: string
  excerpt: string
  readMinutes: number
  likes: number
  featured: boolean
  publishedAt: string | null
  tags: string[]
}

/** 上一篇、下一篇使用的文章简要信息。 */
export interface PostBrief {
  id: string
  slug: string
  title: string
}

export interface PostDetail extends PostSummary {
  contentHtml: string
  prev: PostBrief | null
  next: PostBrief | null
}

export interface LikeResult {
  liked: boolean
  likes: number
}

export interface PostFilters {
  page: number
  /** 标签名称。 */
  tag?: string
}

/** 列表每页的文章数，与接口的默认值相同。 */
export const PAGE_SIZE = 10

export function getPosts(filters: PostFilters) {
  const query = new URLSearchParams({ page: String(filters.page), size: String(PAGE_SIZE) })
  if (filters.tag) {
    query.set('tag', filters.tag)
  }
  return http.get<PageResult<PostSummary>>(`/api/posts?${query}`)
}

export function getPost(slug: string) {
  return http.get<PostDetail>(`/api/posts/${encodeURIComponent(slug)}`)
}

/** 一条评论。 */
export interface CommentItem {
  id: string
  nickname: string
  content: string
  createdAt: string
}

/** 点赞或取消点赞，由接口根据读者账号判断是哪一种。需要登录。 */
export function toggleLike(postId: string, token: string) {
  return http.post<LikeResult>(`/api/posts/${postId}/like`, undefined, {
    Authorization: `Bearer ${token}`,
  })
}

/** 读取当前读者对一篇文章的点赞状态。需要登录。 */
export function getLikeStatus(postId: string, token: string) {
  return request<LikeResult>('/api/posts/' + postId + '/like', 'GET', undefined, {
    Authorization: 'Bearer ' + token,
  })
}

/** 一篇文章的全部评论。 */
export function getComments(postId: string) {
  return http.get<CommentItem[]>(`/api/posts/${postId}/comments`)
}

/** 发表评论。需要登录。 */
export function addComment(postId: string, content: string, token: string) {
  return http.post<CommentItem>(`/api/posts/${postId}/comments`, { content }, {
    Authorization: `Bearer ${token}`,
  })
}
