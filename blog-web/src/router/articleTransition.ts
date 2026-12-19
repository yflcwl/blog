import type { NavigationGuard, RouterScrollBehavior } from 'vue-router'
import { motionEnabled } from '../utils/motion'

let cancelScroll: (() => void) | undefined
let active: ViewTransition | undefined
let rendered: (() => void) | undefined

export const beginArticleTransition: NavigationGuard = (to, from) => {
  cancelScroll?.()
  active?.skipTransition()
  rendered?.()
  rendered = undefined
  const opening = to.name === 'post'
  const list = opening ? from : to
  if ((!opening && from.name !== 'post') || !['home', 'archive', 'tags'].includes(String(list.name))) return
  if (!document.startViewTransition || !motionEnabled() || document.hidden) return

  const slug = (opening ? to : from).params.slug
  const source = Array.from(document.querySelectorAll<HTMLElement>('main [data-post-title]'))
    .find(title => title.dataset.postTitle === slug)
  if (!source || document.querySelector('.el-overlay')?.getClientRects().length) return
  const rect = source.getBoundingClientRect()
  if (rect.bottom < 0 || rect.top > innerHeight) return

  source.style.viewTransitionName = 'article-title'
  document.documentElement.classList.add('article-transition')
  // 放行路由后等待异步文章渲染，慢请求只保留短暂的旧页面快照。
  return new Promise<void>(proceed => {
    const transition = document.startViewTransition(() => new Promise<void>(resolve => {
      const timer = window.setTimeout(() => {
        transition.skipTransition()
        resolve()
      }, 450)
      rendered = () => {
        window.clearTimeout(timer)
        resolve()
      }
      proceed()
    }))
    active = transition
    // 路由被下一次点击打断时，浏览器会拒绝 ready。
    transition.ready.catch(() => {})
    transition.finished.finally(() => {
      source.style.viewTransitionName = ''
      if (active !== transition) return
      active = undefined
      rendered = undefined
      document.documentElement.classList.remove('article-transition')
      document.querySelectorAll<HTMLElement>('main [data-post-title]').forEach(title => {
        title.style.viewTransitionName = ''
      })
    })
  })
}

export const articleScroll: RouterScrollBehavior = async (to, from, saved) => {
  const position = saved ?? { left: 0, top: 0 }
  const finish = rendered
  if (!finish && !saved?.top) return position
  const slug = (to.name === 'post' ? to : from).params.slug
  if (!slug || (to.name !== 'post' && from.name !== 'post')) return position

  // 列表未返回时页面高度不足，直接滚动会导致返回位置被截断。
  const selector = 'main [data-post-title], main [role="status"]:not([aria-label])'
  if (!document.querySelector(selector)) {
    const ready = await new Promise<boolean>(resolve => {
      const observer = new MutationObserver(() => {
        if (document.querySelector(selector)) stop()
      })
      const timer = window.setTimeout(stop, saved?.top ? 3000 : 450)
      cancelScroll = () => stop(false)
      function stop(current = true) {
        cancelScroll = undefined
        observer.disconnect()
        window.clearTimeout(timer)
        resolve(current)
      }
      observer.observe(document.querySelector('main') ?? document.body, { childList: true, subtree: true })
    })
    if (!ready) return false
  }
  if (finish && finish === rendered) {
    const target = Array.from(document.querySelectorAll<HTMLElement>('main [data-post-title]'))
      .find(title => title.dataset.postTitle === slug)
    if (target) target.style.viewTransitionName = 'article-title'
    window.scrollTo({ ...position, behavior: 'instant' })
    finish()
    return false
  }
  return { ...position, behavior: 'instant' }
}
