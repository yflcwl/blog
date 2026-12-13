import { http } from './http'

/** 站点信息，来自后端配置。未填写的项为空字符串。 */
export interface SiteInfo {
  name: string
  author: string
  about: string
}

export function getSite() {
  return http.get<SiteInfo>('/api/site')
}
