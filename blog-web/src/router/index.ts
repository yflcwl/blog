import { createRouter, createWebHistory } from 'vue-router'
import AboutView from '../pages/AboutView.vue'
import ArchiveView from '../pages/ArchiveView.vue'
import HomeView from '../pages/HomeView.vue'
import PostView from '../pages/PostView.vue'
import TagsView from '../pages/TagsView.vue'
import LoginView from '../pages/admin/LoginView.vue'
import AdminCategoriesView from '../pages/admin/AdminCategoriesView.vue'
import AdminPostEditorView from '../pages/admin/PostEditorView.vue'
import AdminPostsView from '../pages/admin/AdminPostsView.vue'
import { isNavName } from './navState'
import { lastListRoute } from '../stores/navigation'
import { useAuthStore } from '../stores/auth'

export type RouteName =
  | 'home'
  | 'archive'
  | 'tags'
  | 'about'
  | 'post'
  | 'admin-login'
  | 'admin-posts'
  | 'admin-post-edit'
  | 'admin-categories'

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
  { path: '/about', name: 'about', component: AboutView, meta: { title: '关于', admin: false } },
  { path: '/posts/:slug', name: 'post', component: PostView, meta: { title: '', admin: false } },
  { path: '/admin/login', name: 'admin-login', component: LoginView, meta: { title: '登录', admin: true } },
  { path: '/admin/posts', name: 'admin-posts', component: AdminPostsView, meta: { title: '文章', admin: true } },
  {
    path: '/admin/posts/:id/edit',
    name: 'admin-post-edit',
    component: AdminPostEditorView,
    meta: { title: '编辑文章', admin: true },
  },
  {
    path: '/admin/categories',
    name: 'admin-categories',
    component: AdminCategoriesView,
    meta: { title: '分类', admin: true },
  },
]

export const router = createRouter({
  history: createWebHistory(),
  routes,
  // 新打开的页面从顶部开始；浏览器的前进和后退恢复离开时的位置
  scrollBehavior(_to, _from, savedPosition) {
    return savedPosition ?? { top: 0 }
  },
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
  return true
})

router.afterEach((to) => {
  if (isNavName(to.name)) {
    lastListRoute.value = to.name
  }
})
