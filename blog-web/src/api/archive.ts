import { http } from './http'

/** 归档中的一篇文章。 */
export interface ArchivePost {
  id: string
  slug: string
  title: string
  publishedAt: string | null
  categoryName: string | null
}

export interface ArchiveMonth {
  month: number
  posts: ArchivePost[]
}

export interface ArchiveYear {
  year: number
  months: ArchiveMonth[]
}

export function getArchive() {
  return http.get<ArchiveYear[]>('/api/archive')
}
