import { http } from './http'
import type { PostBrief } from './posts'

export interface ArchiveMonth {
  month: number
  posts: PostBrief[]
}

export interface ArchiveYear {
  year: number
  months: ArchiveMonth[]
}

export function getArchive() {
  return http.get<ArchiveYear[]>('/api/archive')
}
