<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { useSiteStore } from '../stores/site'
import { useSearchModal } from '../composables/useSearchModal'
import { useReaderStore } from '../stores/reader'
import { lastListRoute } from '../stores/navigation'
import { activeNav, LIST_ROUTES } from '../router/navState'

const site = useSiteStore()
const reader = useReaderStore()
const route = useRoute()
const { open } = useSearchModal()

const NAV_LABELS = { home: '首页', archive: '归档', tags: '标签', about: '关于' } as const

const current = computed(() => activeNav(route, lastListRoute.value))
</script>

<template>
  <header class="fixed top-4 inset-x-0 z-40 px-4">
    <div
      class="max-w-2xl mx-auto glass-capsule-nav rounded-full px-3 sm:px-3.5 py-1.5 grid grid-cols-[1fr_auto_1fr] items-center gap-2"
    >
      <!-- 左侧：站点标识 -->
      <RouterLink
        to="/"
        class="justify-self-start flex items-center gap-2 pl-1.5 pr-2.5 py-1.5 rounded-full hover:bg-white/60 active:scale-95 transition-all shrink-0"
        aria-label="回到首页"
      >
        <span class="w-2.5 h-2.5 rounded-full brand-dot shrink-0"></span>
        <span class="text-sm font-bold text-inkHeading tracking-tight truncate max-w-[96px] sm:max-w-none">
          {{ site.site.name || 'Blog' }}
        </span>
      </RouterLink>

      <!-- 中间：严格水平居中导航菜单 -->
      <nav class="justify-self-center flex items-center gap-0.5 sm:gap-1" aria-label="主导航">
        <RouterLink
          v-for="name in LIST_ROUTES"
          :key="name"
          :to="name === 'home' ? '/' : `/${name}`"
          class="px-2.5 sm:px-3.5 py-1.5 rounded-full text-xs sm:text-[13px] border transition-all duration-300 ease-out active:scale-95 whitespace-nowrap"
          :class="
            current === name
              ? 'nav-pill-active text-[#0284C7] font-semibold border-[#05A5FA]/25 shadow-[0_2px_10px_-2px_rgba(5,165,250,0.16)]'
              : 'border-transparent text-inkBody font-medium hover:text-inkHeading hover:bg-white/60'
          "
        >
          {{ NAV_LABELS[name] }}
        </RouterLink>
      </nav>

      <!-- 右侧：搜索与轻量登录区 -->
      <div class="justify-self-end flex items-center gap-1.5 sm:gap-2 shrink-0">
        <button
          type="button"
          aria-label="搜索文章"
          class="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-[rgba(15,23,42,0.04)] hover:bg-white/80 border border-transparent hover:border-[#05A5FA]/30 text-inkMuted hover:text-[#0284C7] active:scale-95 transition-all cursor-pointer"
          @click="open"
        >
          <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M21 21l-4.35-4.35m1.85-5.15a7 7 0 11-14 0 7 7 0 0114 0z"
            />
          </svg>
          <span class="hidden sm:inline font-mono text-[10.5px] px-1.5 py-0.5 rounded bg-white/70 text-inkMuted">
            ⌘K
          </span>
        </button>

        <span class="w-px h-[14px] bg-slate-300/60" aria-hidden="true"></span>

        <!-- 读者登录态：未登录显示克制的轻量描边按钮，已登录显示用户名和退出 -->
        <template v-if="reader.isLoggedIn">
          <span class="hidden sm:inline text-xs font-medium text-inkHeading px-1 max-w-[76px] truncate">
            {{ reader.username }}
          </span>
          <button
            type="button"
            class="text-xs font-medium px-2.5 py-1.5 rounded-full hover:bg-white/70 text-inkMuted hover:text-inkHeading active:scale-95 transition-all cursor-pointer"
            @click="reader.logout()"
          >
            退出
          </button>
        </template>
        <template v-else>
          <RouterLink
            to="/login"
            class="text-xs font-medium px-3 py-1.5 rounded-full bg-white/35 hover:bg-white/75 text-inkBody hover:text-[#0284C7] border border-slate-300/55 hover:border-[#05A5FA]/35 backdrop-blur-sm active:scale-95 transition-all whitespace-nowrap"
          >
            登录
          </RouterLink>
        </template>
      </div>
    </div>
  </header>
</template>

<style scoped>
.nav-pill-active {
  background: linear-gradient(135deg, rgba(5, 165, 250, 0.14), rgba(102, 212, 200, 0.16));
}
</style>
