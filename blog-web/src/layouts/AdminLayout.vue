<template>
  <div
    class="max-w-5xl mx-auto px-4 sm:px-6 min-h-dvh"
    :class="isLogin ? 'flex items-center justify-center' : 'py-6 sm:py-8'"
  >
    <div v-if="isLogin" class="fixed top-4 right-4 z-40">
      <ThemeToggle />
    </div>
    <div v-if="!isLogin" class="w-full">
      <header
        class="border-b border-neutral-200 py-3 flex-wrap flex items-center justify-between gap-3 mb-9"
      >
        <div class="flex items-center gap-3">
          <span class="w-2.5 h-2.5 rounded-full brand-dot ml-1 shrink-0" aria-hidden="true"></span>
          <nav class="flex items-center gap-1" aria-label="后台导航">
            <RouterLink
              to="/admin/posts"
              class="action action-sm"
              :class="
                isActive('admin-posts')
                  ? 'action-primary'
                  : 'action-quiet'
              "
            >
              文章
            </RouterLink>
            <RouterLink
              to="/admin/tags"
              class="action action-sm"
              :class="
                isActive('admin-tags')
                  ? 'action-primary'
                  : 'action-quiet'
              "
            >
              标签
            </RouterLink>
            <RouterLink
              to="/admin/series"
              class="action action-sm"
              :class="
                isActive('admin-series')
                  ? 'action-primary'
                  : 'action-quiet'
              "
            >
              专栏
            </RouterLink>
            <RouterLink
              to="/admin/comments"
              class="action action-sm"
              :class="
                isActive('admin-comments')
                  ? 'action-primary'
                  : 'action-quiet'
              "
            >
              评论
            </RouterLink>
            <RouterLink
              to="/admin/dashboard"
              class="action action-sm"
              :class="
                isActive('admin-dashboard')
                  ? 'action-primary'
                  : 'action-quiet'
              "
            >
              看板
            </RouterLink>
          </nav>
        </div>

        <div class="flex items-center gap-1 sm:gap-3">
          <ThemeToggle />
          <RouterLink
            to="/"
            class="action action-sm action-quiet"
          >
            查看前台
          </RouterLink>
          <button
            type="button"
            class="action action-sm action-quiet action-danger"
            @click="logout"
          >
            退出登录
          </button>
        </div>
      </header>

      <RouterView />
    </div>
    <RouterView v-else />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import { runActiveLeaveGuard } from '../composables/useLeaveGuard'
import ThemeToggle from '../components/ThemeToggle.vue'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

// 登录页不显示后台导航栏
const isLogin = computed(() => route.name === 'admin-login')

function isActive(name: string) {
  return route.name === name
}

async function logout() {
  if (!(await runActiveLeaveGuard())) return
  await auth.logout()
  await router.replace({ name: 'admin-login' })
}
</script>
