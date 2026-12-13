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

/** 附加在每次请求上的请求头，由登录状态维护。 */
let extraHeaders: Record<string, string> = {}

/** 响应不是接口格式或后端不可达时的错误码。 */
const NO_CODE = -1

/** 收到未登录响应时的回调，由登录状态设置。 */
let onUnauthorized: (() => void) | null = null

/**
 * 发送请求并返回 data。
 * 后端返回非 0 的 code、响应不是接口格式、网络不通，这三种情况都抛出 ApiError。
 */
export async function request<T>(path: string, method: HttpMethod = 'GET', body?: unknown): Promise<T> {
  const headers: Record<string, string> = { ...extraHeaders }
  let payload: string | undefined
  if (body !== undefined) {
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
    onUnauthorized?.()
  }
  if (envelope && envelope.code === 0 && response.ok) {
    return envelope.data
  }
  throw new ApiError(envelope?.code ?? NO_CODE, envelope?.message || '请求失败', response.status)
}

export const http = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown) => request<T>(path, 'POST', body),
  put: <T>(path: string, body?: unknown) => request<T>(path, 'PUT', body),
  delete: <T>(path: string) => request<T>(path, 'DELETE'),
}

/** 设置之后每个请求都会带上的请求头，例如登录令牌。 */
export function setRequestHeaders(headers: Record<string, string>) {
  extraHeaders = { ...headers }
}

/** 设置收到未登录响应时的处理，例如跳转到登录页。 */
export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler
}
