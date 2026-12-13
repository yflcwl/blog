import { http } from './http'

/** 登录成功返回的令牌，登录后每个后台请求都会带上它。 */
export function login(username: string, password: string) {
  return http.post<{ token: string }>('/api/admin/auth/login', { username, password }).then((data) => data.token)
}

/** 退出登录。后端会把当前令牌记入失效表，之后这个令牌不能再使用。 */
export function logout() {
  return http.post<void>('/api/admin/auth/logout')
}
