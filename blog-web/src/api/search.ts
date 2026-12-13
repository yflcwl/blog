import { http } from './http'
import type { PostSummary } from './posts'

/** 关键词为空时接口返回空列表，所以没有关键词时改为列出最新的文章。 */
export function searchPosts(keyword: string) {
  return http.get<PostSummary[]>(`/api/search?q=${encodeURIComponent(keyword)}`)
}
