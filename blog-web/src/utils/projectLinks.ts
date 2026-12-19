/** 项目外链只接受带主机名的绝对 HTTP/HTTPS 地址。 */
export function safeExternalUrl(value?: string | null): string | null {
  if (typeof value !== 'string') {
    return null
  }
  const trimmed = value.trim()
  if (!/^https?:\/\//i.test(trimmed) || /\s/.test(trimmed)) {
    return null
  }
  try {
    const url = new URL(trimmed)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      return null
    }
    return url.hostname ? trimmed : null
  } catch {
    return null
  }
}

/** 相关文章 slug 去重并保持配置顺序，忽略空白项。 */
export function uniqueSlugs(slugs?: readonly string[] | null): string[] {
  if (!slugs) {
    return []
  }
  const seen = new Set<string>()
  const result: string[] = []
  for (const value of slugs) {
    const slug = value.trim()
    if (!slug || seen.has(slug)) {
      continue
    }
    seen.add(slug)
    result.push(slug)
  }
  return result
}
