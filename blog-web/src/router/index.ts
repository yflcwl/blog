import { beginArticleTransition, articleScroll } from './articleTransition'
import { createRouter, createWebHistory } from 'vue-router'
import AboutView from '../pages/AboutView.vue'
import ArchiveView from '../pages/ArchiveView.vue'
import HomeView from '../pages/HomeView.vue'
import PostView from '../pages/PostView.vue'
import SeriesView from '../pages/SeriesView.vue'
import SeriesDetailView from '../pages/SeriesDetailView.vue'
import ProjectsView from '../pages/ProjectsView.vue'
import MeView from '../pages/MeView.vue'
import TagsView from '../pages/TagsView.vue'
import AuthView from '../pages/AuthView.vue'
import LoginView from '../pages/admin/LoginView.vue'
import AdminPostEditorView from '../pages/admin/PostEditorView.vue'
import AdminPostsView from '../pages/admin/AdminPostsView.vue'
import AdminSeriesView from '../pages/admin/AdminSeriesView.vue'
import AdminTagsView from '../pages/admin/AdminTagsView.vue'
import AdminCommentsView from '../pages/admin/AdminCommentsView.vue'
import AdminDashboardView from '../pages/admin/AdminDashboardView.vue'
import NotFoundView from '../pages/NotFoundView.vue'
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
  { path: '/archive', name: 'archive', component: ArchiveView, meta: { title: '归档', admin: false } },
  { path: '/tags', name: 'tags', component: TagsView, meta: { title: '标签', admin: false } },
  { path: '/series', name: 'series', component: SeriesView, meta: { title: '专栏', admin: false } },
  { path: '/series/:slug', name: 'series-detail', component: SeriesDetailView, meta: { title: '专栏', admin: false } },
  { path: '/about', name: 'about', component: AboutView, meta: { title: '关于', admin: false } },
  { path: '/posts/:slug', name: 'post', component: PostView, meta: { title: '', admin: false } },
  ...(projects.length > 0
    ? [{ path: '/projects', name: 'projects', component: ProjectsView, meta: { title: '项目', admin: false } }]
    : []),
  { path: '/me', name: 'me', component: MeView, meta: { title: '个人中心', admin: false } },
  { path: '/login', name: 'login', component: AuthView, meta: { title: '登录', admin: false } },
  { path: '/register', name: 'register', component: AuthView, meta: { title: '注册', admin: false } },
  { path: '/admin/login', name: 'admin-login', component: LoginView, meta: { title: '登录', admin: true } },
  // /admin 重定向到文章列表，未登录时会被下方的守卫拦到 /admin/login
  { path: '/admin', redirect: '/admin/posts' },
  { path: '/admin/posts', name: 'admin-posts', component: AdminPostsView, meta: { title: '文章', admin: true } },
  {
    path: '/admin/posts/new',
    name: 'admin-post-new',
    component: AdminPostEditorView,
    meta: { title: '新建文章', admin: true },
  },
  { path: '/admin/tags', name: 'admin-tags', component: AdminTagsView, meta: { title: '标签', admin: true } },
  { path: '/admin/series', name: 'admin-series', component: AdminSeriesView, meta: { title: '专栏', admin: true } },
  { path: '/admin/comments', name: 'admin-comments', component: AdminCommentsView, meta: { title: '评论', admin: true } },
  { path: '/admin/dashboard', name: 'admin-dashboard', component: AdminDashboardView, meta: { title: '阅读看板', admin: true } },
  {
    path: '/admin/posts/:id/edit',
    name: 'admin-post-edit',
    component: AdminPostEditorView,
    meta: { title: '编辑文章', admin: true },
  },
  // 未匹配的路径统一落到 404 页
  { path: '/:pathMatch(.*)*', name: 'not-found', component: NotFoundView, meta: { title: '页面不存在', admin: false } },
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
