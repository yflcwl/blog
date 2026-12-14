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
      class="max-w-3xl mx-auto glass-capsule-nav rounded-full px-3 sm:px-5 py-2 flex items-center justify-between gap-2"
    >
      <RouterLink
        to="/"
        class="flex items-center gap-2.5 pl-1.5 pr-2.5 py-1 rounded-full hover:bg-white/60 transition-colors shrink-0"
      >
        <span class="w-2.5 h-2.5 rounded-full brand-dot shrink-0"></span>
        <span v-if="site.site.name" class="text-sm sm:text-[15px] font-bold text-inkHeading tracking-tight">
          {{ site.site.name }}
        </span>
      </RouterLink>

      <nav class="flex items-center gap-0.5 sm:gap-1" aria-label="主导航">
        <RouterLink
          v-for="name in LIST_ROUTES"
          :key="name"
          :to="name === 'home' ? '/' : `/${name}`"
          class="px-3 sm:px-4 py-1.5 rounded-full text-xs sm:text-sm font-medium transition-all"
          :class="
            current === name
              ? 'bg-glacierPrimary text-white shadow-sm shadow-glacierPrimary/25'
              : 'text-inkBody hover:text-glacierPrimary hover:bg-white/70'
          "
        >
          {{ NAV_LABELS[name] }}
        </RouterLink>
      </nav>

      <button
        type="button"
        aria-label="搜索文章"
        class="flex items-center gap-2 px-2.5 sm:px-3.5 py-1.5 rounded-full bg-white/75 hover:bg-white border border-slate-200/70 hover:border-glacierPrimary/40 text-inkMuted hover:text-inkHeading transition-all cursor-pointer shrink-0"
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
        <span class="hidden sm:inline font-mono text-[11px] px-1.5 py-0.5 rounded bg-slate-100/90 text-inkMuted">⌘K</span>
      </button>

      <!-- 读者登录态：未登录显示登录入口，已登录显示用户名和退出 -->
      <template v-if="reader.isLoggedIn">
        <span class="hidden sm:inline text-xs font-medium text-inkHeading px-2">{{ reader.username }}</span>
        <button
          type="button"
          class="text-xs font-medium px-2.5 py-1.5 rounded-full hover:bg-white/70 text-inkMuted hover:text-inkHeading transition cursor-pointer shrink-0"
          @click="reader.logout()"
        >
          退出
        </button>
      </template>
      <template v-else>
        <RouterLink
          to="/login"
          class="text-xs sm:text-sm font-medium px-3.5 py-1.5 rounded-full bg-white/50 hover:bg-white/85 text-inkHeading hover:text-glacierPrimary border border-slate-300/75 hover:border-glacierPrimary/45 backdrop-blur-sm transition-all whitespace-nowrap shrink-0"
        >
          登录
        </RouterLink>
      </template>
    </div>
  </header>
</template>
