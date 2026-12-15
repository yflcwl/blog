<template>
  <footer class="max-w-5xl mx-auto px-4 sm:px-6 pb-12 pt-4">
    <div
      class="border-t border-slate-200/70 pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-inkMuted"
    >
      <div class="flex items-center gap-2 font-mono">
        <span class="w-1.5 h-1.5 rounded-full brand-dot"></span>
        <span>© {{ year }}</span>
        <span v-if="site.site.name" class="font-sans text-inkBody">{{ site.site.name }}</span>
      </div>
      <div class="flex items-center gap-5">
        <RouterLink to="/archive" class="hover:text-glacierPrimary transition-colors">文章归档</RouterLink>
        <RouterLink to="/tags" class="hover:text-glacierPrimary transition-colors">全部标签</RouterLink>
        <RouterLink to="/about" class="hover:text-glacierPrimary transition-colors">关于</RouterLink>
      </div>
    </div>
  </footer>
</template>

<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { useSiteStore } from '../stores/site'

const site = useSiteStore()
const year = new Date().getFullYear()
</script>
