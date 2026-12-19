/** 后端统一返回格式。code 为 0 表示成功。 */
interface ApiEnvelope<T> {
  code: number
  message: string
  data: T
}

/** 请求失败时抛出的异常。code 是后端的业务错误码，网络错误时为 -1。 */
export class ApiError extends Error {
  constructor(
    public readonly code: number,
    message: string,
    public readonly status: number,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE'

/** 附加在后台管理请求（/api/admin/）上的请求头，由管理员登录状态维护。 */
let adminHeaders: Record<string, string> = {}

/** 响应不是接口格式或后端不可达时的错误码。 */
const NO_CODE = -1

/** 后台管理请求收到 401 未登录响应时的回调，由管理员登录状态设置。 */
let onAdminUnauthorized: (() => void) | null = null

/** 读者请求携带单次令牌收到 401 时的回调，参数是本次请求实际使用的令牌。 */
let onReaderUnauthorized: ((token: string) => void) | null = null

function bearerTokenFrom(headers?: Record<string, string>): string {
  if (!headers) {
    return ''
  }
  const key = Object.keys(headers).find((name) => name.toLowerCase() === 'authorization')
  if (!key) {
    return ''
  }
  const match = /^Bearer\s+(.+)$/i.exec(headers[key].trim())
  return match ? match[1].trim() : ''
}

/**
 * 发送请求并返回 data。
 * 后端返回非 0 的 code、响应不是接口格式、网络不通，这三种情况都抛出 ApiError。
 * 仅对 /api/admin/ 前缀的请求自动附带管理员认证头并触发管理员 401 登出回调；
 * 非后台请求只有携带单次读者 Bearer 令牌且收到 401 时才触发读者回调，
 * 避免公开接口多余鉴权，也避免读者端、管理员端 401 互相影响。
 */
export async function request<T>(
  path: string,
  method: HttpMethod = 'GET',
  body?: unknown,
  perRequestHeaders?: Record<string, string>,
): Promise<T> {
  const isAdminRequest = path.startsWith('/api/admin/')
  const readerToken = isAdminRequest ? '' : bearerTokenFrom(perRequestHeaders)
  const headers: Record<string, string> = isAdminRequest
    ? { ...adminHeaders, ...perRequestHeaders }
    : { ...perRequestHeaders }
  let payload: string | FormData | undefined
  if (body instanceof FormData) {
    payload = body
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
    payload = JSON.stringify(body)
  }
  let response: Response
  try {
    response = await fetch(path, { method, headers, body: payload })
  } catch {
    throw new ApiError(NO_CODE, '网络连接失败', 0)
  }
  let envelope: ApiEnvelope<T> | null = null
  try {
    envelope = (await response.json()) as ApiEnvelope<T>
  } catch {
    envelope = null
  }
  if (response.status === 401) {
    if (isAdminRequest) {
      onAdminUnauthorized?.()
    } else if (readerToken) {
      onReaderUnauthorized?.(readerToken)
    }
  }
  if (envelope && envelope.code === 0 && response.ok) {
    return envelope.data
  }
  throw new ApiError(envelope?.code ?? NO_CODE, envelope?.message || '请求失败', response.status)
}

export const http = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown, headers?: Record<string, string>) =>
    request<T>(path, 'POST', body, headers),
  put: <T>(path: string, body?: unknown, headers?: Record<string, string>) =>
    request<T>(path, 'PUT', body, headers),
  delete: <T>(path: string) => request<T>(path, 'DELETE'),
}

/** 设置之后后台请求（/api/admin/）都会带上的请求头，例如管理员登录令牌。 */
export function setRequestHeaders(headers: Record<string, string>) {
  adminHeaders = { ...headers }
}

/** 设置后台请求收到未登录响应时的处理，例如清空管理员登录状态。 */
export function setUnauthorizedHandler(handler: (() => void) | null) {
  onAdminUnauthorized = handler
}

/** 设置读者请求收到未登录响应时的处理，回调参数是本次请求使用的读者令牌。 */
export function setReaderUnauthorizedHandler(handler: ((token: string) => void) | null) {
  onReaderUnauthorized = handler
}
