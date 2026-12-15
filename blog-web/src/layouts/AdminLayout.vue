<template>
  <BackgroundOrbs />
  <div
    class="max-w-5xl mx-auto px-4 sm:px-6 min-h-dvh"
    :class="isLogin ? 'flex items-center justify-center' : 'py-6 sm:py-8'"
  >
    <div v-if="!isLogin" class="w-full">
      <header
        class="glass-capsule-nav rounded-full px-3 sm:px-5 py-1.5 flex items-center justify-between gap-3 mb-9"
      >
        <div class="flex items-center gap-3">
          <span class="w-2.5 h-2.5 rounded-full brand-dot ml-1 shrink-0" aria-hidden="true"></span>
          <nav class="flex items-center gap-1" aria-label="后台导航">
            <RouterLink
              to="/admin/posts"
              class="px-4 py-1.5 rounded-full text-xs sm:text-sm font-medium active:scale-95 transition-all whitespace-nowrap"
              :class="
                isActive('admin-posts')
                  ? 'bg-glacierPrimary text-white shadow-[0_4px_14px_-2px_rgba(5,165,250,0.45)]'
                  : 'text-inkBody hover:text-inkHeading hover:bg-white/75'
              "
            >
              文章
            </RouterLink>
            <RouterLink
              to="/admin/tags"
              class="px-4 py-1.5 rounded-full text-xs sm:text-sm font-medium active:scale-95 transition-all whitespace-nowrap"
              :class="
                isActive('admin-tags')
                  ? 'bg-glacierPrimary text-white shadow-[0_4px_14px_-2px_rgba(5,165,250,0.45)]'
                  : 'text-inkBody hover:text-inkHeading hover:bg-white/75'
              "
            >
              标签
            </RouterLink>
          </nav>
        </div>

        <div class="flex items-center gap-2 sm:gap-3">
          <RouterLink
            to="/"
            class="text-xs sm:text-sm font-medium px-3 py-1.5 rounded-full text-inkMuted hover:text-inkHeading hover:bg-white/75 transition-all whitespace-nowrap"
          >
            查看前台
          </RouterLink>
          <button
            type="button"
            class="text-xs sm:text-sm font-medium px-3 py-1.5 rounded-full text-inkMuted hover:text-red-500 hover:bg-white/75 active:scale-95 transition-all whitespace-nowrap cursor-pointer"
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
import BackgroundOrbs from '../components/BackgroundOrbs.vue'
import { useAuthStore } from '../stores/auth'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

// 登录页不显示后台导航栏
const isLogin = computed(() => route.name === 'admin-login')

function isActive(name: string) {
  return route.name === name
}

async function logout() {
  await auth.logout()
  await router.replace({ name: 'admin-login' })
}
</script>
