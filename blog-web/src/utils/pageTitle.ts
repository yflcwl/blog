/** 浏览器标签页上显示的标题。 */
export function pageTitle(pageTitle: string, siteName: string): string {
  if (!pageTitle) {
    return siteName
  }
  if (!siteName) {
    return pageTitle
  }
  return `${pageTitle} · ${siteName}`
}
