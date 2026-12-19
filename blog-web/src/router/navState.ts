/** 顶部导航中的页面。 */
export const LIST_ROUTES = ['home', 'archive', 'tags', 'series', 'about'] as const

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

/** “返回列表”的去向。 */
export type ListReturn = { kind: 'back' } | { kind: 'path'; path: string }

/**
 * 决定文章页的“返回列表”去哪里。
 * back 是浏览器历史记录中的上一个站内地址：有它说明读者是从站内某个页面点进来的，回到上一页即可；
 * 没有它说明读者是直接打开这篇文章的（例如来自搜索引擎），这时回到来源列表页。
 */
export function listReturnTarget(back: unknown, lastListRoute: NavName): ListReturn {
  if (typeof back === 'string' && back) {
    return { kind: 'back' }
  }
  return { kind: 'path', path: lastListRoute === 'home' ? '/' : `/${lastListRoute}` }
}
