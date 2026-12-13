/** 顶部导航中的四个页面。 */
export const LIST_ROUTES = ['home', 'archive', 'tags', 'about'] as const

export type NavName = (typeof LIST_ROUTES)[number]

export function isNavName(name: unknown): name is NavName {
  return typeof name === 'string' && (LIST_ROUTES as readonly string[]).includes(name)
}

/**
 * 计算顶部导航中应该高亮哪一项。
 * 文章页本身不在导航中，高亮读者进入文章之前所在的列表页；没有这样的页面时高亮首页。
 */
export function activeNav(route: { name: unknown }, lastListRoute: NavName | null): NavName | null {
  if (isNavName(route.name)) {
    return route.name
  }
  if (route.name === 'post') {
    return lastListRoute ?? 'home'
  }
  return null
}
