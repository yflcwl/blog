import { http } from './http'

/** 发送注册验证码到指定邮箱。 */
export function sendRegisterCode(email: string) {
  return http.post<void>('/api/auth/register/send-code', { email })
}

/** 提交注册：校验验证码并创建账号。 */
export function register(params: {
  username: string
  nickname: string
  email: string
  code: string
  password: string
}) {
  return http.post<void>('/api/auth/register', params)
}

/** 读者登录：用户名或邮箱加密码，返回令牌、用户名、邮箱和昵称。 */
export function login(account: string, password: string) {
  return http.post<{ token: string; username: string; email: string; nickname: string }>(
    '/api/auth/login',
    { account, password },
  )
}

/** 修改当前读者昵称。 */
export function updateNickname(nickname: string, token: string) {
  return http.put<{ nickname: string }>(
    '/api/auth/nickname',
    { nickname },
    { Authorization: `Bearer ${token}` },
  )
}
