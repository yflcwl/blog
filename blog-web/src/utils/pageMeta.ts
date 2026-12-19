export interface ArticleMetaInput {
  title: string
  excerpt: string
  slug: string
}

const ARTICLE_META_SELECTORS = [
  'meta[name="description"]',
  'link[rel="canonical"]',
  'meta[property="og:title"]',
  'meta[property="og:description"]',
  'meta[property="og:url"]',
]

/** 清理文章分享元数据，避免站内切换后残留上一篇文章的信息。 */
export function clearArticleMeta() {
  if (typeof document === 'undefined') return
  for (const selector of ARTICLE_META_SELECTORS) {
    for (const element of Array.from(document.head.querySelectorAll(selector))) {
      element.remove()
    }
  }
}

/** 为当前文章更新 description、canonical 和 Open Graph 元数据。 */
export function setArticleMeta(post: ArticleMetaInput) {
  if (typeof document === 'undefined') return
  clearArticleMeta()
  const url = `${window.location.origin}/posts/${encodeURIComponent(post.slug)}`
  const appendMeta = (attribute: 'name' | 'property', key: string, content: string) => {
    const element = document.createElement('meta')
    element.setAttribute(attribute, key)
    element.setAttribute('content', content)
    document.head.appendChild(element)
  }
  appendMeta('name', 'description', post.excerpt)
  appendMeta('property', 'og:title', post.title)
  appendMeta('property', 'og:description', post.excerpt)
  appendMeta('property', 'og:url', url)
  const canonical = document.createElement('link')
  canonical.setAttribute('rel', 'canonical')
  canonical.setAttribute('href', url)
  document.head.appendChild(canonical)
}
