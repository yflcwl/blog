<template>
  <BackgroundOrbs />
  <div class="max-w-5xl mx-auto px-4 sm:px-6 py-8 min-h-screen">
    <header class="flex items-center justify-between mb-8">
      <nav class="flex items-center gap-2" aria-label="后台导航">
        <RouterLink
          to="/admin/posts"
          class="px-4 py-1.5 rounded-full text-sm font-medium transition whitespace-nowrap"
          :class="isActive('admin-posts') ? 'bg-glacierPrimary text-white shadow-sm' : 'bg-white/70 hover:bg-white text-inkBody border border-white/90'"
        >
          文章
        </RouterLink>
        <RouterLink
          to="/admin/categories"
          class="px-4 py-1.5 rounded-full text-sm font-medium transition whitespace-nowrap"
          :class="isActive('admin-categories') ? 'bg-glacierPrimary text-white shadow-sm' : 'bg-white/70 hover:bg-white text-inkBody border border-white/90'"
        >
          分类
        </RouterLink>
      </nav>
      <div class="flex items-center gap-3">
        <RouterLink to="/" class="text-sm text-inkMuted hover:text-inkHeading transition whitespace-nowrap">
          查看前台
        </RouterLink>
        <button
          type="button"
          class="text-sm text-inkMuted hover:text-inkHeading transition whitespace-nowrap cursor-pointer"
          @click="logout"
        >
          退出登录
        </button>
      </div>
    </header>

    <RouterView />
  </div>
  <Toast />
</template>

<script setup lang="ts">
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import BackgroundOrbs from '../components/BackgroundOrbs.vue'
import Toast from '../components/Toast.vue'
import { useAuthStore } from '../stores/auth'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

function isActive(name: string) {
  return route.name === name
}

async function logout() {
  await auth.logout()
  await router.replace({ name: 'admin-login' })
}
</script>
