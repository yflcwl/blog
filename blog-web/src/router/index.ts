import { beginArticleTransition, articleScroll } from './articleTransition'
import { createRouter, createWebHistory } from 'vue-router'
import HomeView from '../pages/HomeView.vue'
import PostView from '../pages/PostView.vue'
import { isNavName } from './navState'
import { lastListRoute } from '../stores/navigation'
import { projects } from '../data/projects'
import { useAuthStore } from '../stores/auth'
import { useReaderStore } from '../stores/reader'

declare module 'vue-router' {
  interface RouteMeta {
    /** 浏览器标签页的标题。 */
    title: string
    /** 后台页面不使用前台的布局。 */
    admin: boolean
  }
}

const routes = [
  { path: '/', name: 'home', component: HomeView, meta: { title: '', admin: false } },
  { path: '/archive', name: 'archive', component: () => import('../pages/ArchiveView.vue'), meta: { title: '归档', admin: false } },
  { path: '/tags', name: 'tags', component: () => import('../pages/TagsView.vue'), meta: { title: '标签', admin: false } },
  { path: '/series', name: 'series', component: () => import('../pages/SeriesView.vue'), meta: { title: '专栏', admin: false } },
  { path: '/series/:slug', name: 'series-detail', component: () => import('../pages/SeriesDetailView.vue'), meta: { title: '专栏', admin: false } },
  { path: '/about', name: 'about', component: () => import('../pages/AboutView.vue'), meta: { title: '关于', admin: false } },
  { path: '/posts/:slug', name: 'post', component: PostView, meta: { title: '', admin: false } },
  ...(projects.length > 0
    ? [{ path: '/projects', name: 'projects', component: () => import('../pages/ProjectsView.vue'), meta: { title: '项目', admin: false } }]
    : []),
  { path: '/me', name: 'me', component: () => import('../pages/MeView.vue'), meta: { title: '个人中心', admin: false } },
  { path: '/login', name: 'login', component: () => import('../pages/AuthView.vue'), meta: { title: '登录', admin: false } },
  { path: '/register', name: 'register', component: () => import('../pages/AuthView.vue'), meta: { title: '注册', admin: false } },
  { path: '/admin/login', name: 'admin-login', component: () => import('../pages/admin/LoginView.vue'), meta: { title: '登录', admin: true } },
  // /admin 重定向到文章列表，未登录时会被下方的守卫拦到 /admin/login
  { path: '/admin', redirect: '/admin/posts' },
  { path: '/admin/posts', name: 'admin-posts', component: () => import('../pages/admin/AdminPostsView.vue'), meta: { title: '文章', admin: true } },
  {
    path: '/admin/posts/new',
    name: 'admin-post-new',
    component: () => import('../pages/admin/PostEditorView.vue'),
    meta: { title: '新建', admin: true },
  },
  { path: '/admin/tags', name: 'admin-tags', component: () => import('../pages/admin/AdminTagsView.vue'), meta: { title: '标签', admin: true } },
  { path: '/admin/series', name: 'admin-series', component: () => import('../pages/admin/AdminSeriesView.vue'), meta: { title: '专栏', admin: true } },
  { path: '/admin/comments', name: 'admin-comments', component: () => import('../pages/admin/AdminCommentsView.vue'), meta: { title: '评论', admin: true } },
  { path: '/admin/dashboard', name: 'admin-dashboard', component: () => import('../pages/admin/AdminDashboardView.vue'), meta: { title: '阅读看板', admin: true } },
  {
    path: '/admin/posts/:id/edit',
    name: 'admin-post-edit',
    component: () => import('../pages/admin/PostEditorView.vue'),
    meta: { title: '编辑文章', admin: true },
  },
  // 未匹配的路径统一落到 404 页
  { path: '/:pathMatch(.*)*', name: 'not-found', component: () => import('../pages/NotFoundView.vue'), meta: { title: '页面不存在', admin: false } },
]

export const router = createRouter({
  history: createWebHistory(),
  routes,
  // 新打开的页面从顶部开始；浏览器的前进和后退恢复离开时的位置
  scrollBehavior: articleScroll,
})

// 后台页面需要登录。未登录时跳转到登录页；已登录访问登录页时回到文章列表。
router.beforeEach((to) => {
  const auth = useAuthStore()
  if (to.name === 'admin-login') {
    return auth.isLoggedIn ? { name: 'admin-posts' } : true
  }
  if (to.meta.admin && !auth.isLoggedIn) {
    return { name: 'admin-login', query: { redirect: to.fullPath } }
  }
  if (to.name === 'me' && !useReaderStore().isLoggedIn) {
    return { name: 'login', query: { redirect: to.fullPath } }
  }
  return true
})

router.beforeResolve(beginArticleTransition)

router.afterEach((to) => {
  if (isNavName(to.name)) {
    lastListRoute.value = to.name
  }
})
