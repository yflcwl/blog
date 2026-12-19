import { http } from './http'

/** 阅读上报结果。counted 表示是否新增了一次阅读次数。 */
export interface ViewReportResponse {
  counted: boolean
}

export const VIEW_VISITOR_ID_KEY = 'blog.viewVisitorId'

const VISITOR_ID_PATTERN = /^[A-Za-z0-9_-]{16,64}$/

function generateVisitorId(): string | null {
  const cryptoObj = globalThis.crypto
  if (cryptoObj && typeof cryptoObj.randomUUID === 'function') {
    try {
      return cryptoObj.randomUUID()
    } catch {
      // 个别环境存在 randomUUID 但不可用，继续尝试安全随机字节
    }
  }
  if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
    const bytes = new Uint8Array(16)
    cryptoObj.getRandomValues(bytes)
    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
  }
  return null
}

function readOrCreateVisitorId(): string | null {
  let storage: Storage
  try {
    storage = window.localStorage
  } catch {
    return null
  }

  try {
    const existing = storage.getItem(VIEW_VISITOR_ID_KEY)
    if (existing && VISITOR_ID_PATTERN.test(existing)) {
      return existing
    }
  } catch {
    return null
  }

  const generated = generateVisitorId()
  if (!generated || !VISITOR_ID_PATTERN.test(generated)) {
    return null
  }
  try {
    storage.setItem(VIEW_VISITOR_ID_KEY, generated)
  } catch {
    return null
  }
  return generated
}

/**
 * 上报一次公开文章阅读。使用同源本地存储中的随机浏览器标识复用身份，
 * 禁用本地存储时跳过且不发请求；上报失败内部吞掉并返回 null，不阻断阅读。
 */
export async function recordPostView(postId: string): Promise<ViewReportResponse | null> {
  const visitorId = readOrCreateVisitorId()
  if (!visitorId) {
    return null
  }
  try {
    return await http.post<ViewReportResponse>(
      `/api/posts/${encodeURIComponent(postId)}/views`,
      { visitorId },
    )
  } catch {
    return null
  }
}
