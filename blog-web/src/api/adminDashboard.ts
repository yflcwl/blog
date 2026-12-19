import { http } from './http'

/** 看板中的一天。collected 为 false 表示早于统计起始日，未采集数据。 */
export interface DashboardDay {
  date: string
  count: number
  collected: boolean
}

/** 近 7 日阅读次数前五的公开文章。 */
export interface DashboardTopPost {
  id: string
  slug: string
  title: string
  count: number
}

/** 后台阅读看板数据。 */
export interface AdminDashboard {
  startDate: string
  todayCount: number
  sevenDayCount: number
  days: DashboardDay[]
  topPosts: DashboardTopPost[]
}

export function getAdminDashboard(): Promise<AdminDashboard> {
  return http.get<AdminDashboard>('/api/admin/dashboard')
}
