import { request } from './http'
import type { PageResult } from './types'
import type { PostSummary } from './posts'

/** 收藏状态。 */
export interface FavoriteStatus {
  favorited: boolean
}

export interface FavoriteListQuery {
  page: number
  size?: number
}

/** 个人中心收藏列表默认每页条数。 */
export const FAVORITE_PAGE_SIZE = 10

function readerHeaders(token: string): Record<string, string> {
  return { Authorization: `Bearer ${token}` }
}

function favoritePath(postId: string): string {
  return `/api/me/favorites/${encodeURIComponent(postId)}`
}

/** 读取当前读者对一篇文章的收藏状态。需要读者登录。 */
export function getFavoriteStatus(postId: string, token: string) {
  return request<FavoriteStatus>(favoritePath(postId), 'GET', undefined, readerHeaders(token))
}

/** 确保当前读者已收藏文章，重复调用结果一致。需要读者登录。 */
export function addFavorite(postId: string, token: string) {
  return request<FavoriteStatus>(favoritePath(postId), 'PUT', undefined, readerHeaders(token))
}

/** 确保当前读者取消收藏文章，重复调用结果一致。需要读者登录。 */
export function removeFavorite(postId: string, token: string) {
  return request<FavoriteStatus>(favoritePath(postId), 'DELETE', undefined, readerHeaders(token))
}

/** 分页读取当前读者收藏的可读文章，按收藏时间倒序。需要读者登录。 */
export function listFavorites(query: FavoriteListQuery, token: string) {
  const params = new URLSearchParams({
    page: String(query.page),
    size: String(query.size ?? FAVORITE_PAGE_SIZE),
  })
  return request<PageResult<PostSummary>>(
    `/api/me/favorites?${params}`,
    'GET',
    undefined,
    readerHeaders(token),
  )
}
