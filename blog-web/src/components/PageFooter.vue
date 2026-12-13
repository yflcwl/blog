<template>
  <footer class="max-w-5xl mx-auto px-4 sm:px-6 pb-12">
    <div
      class="glass-panel rounded-2xl px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-inkMuted"
    >
      <div v-if="site.site.name" class="flex items-center gap-2">
        <span class="w-2 h-2 rounded-full brand-dot"></span>
        <span>© {{ year }} {{ site.site.name }}</span>
      </div>
      <div class="flex items-center gap-4">
        <RouterLink to="/archive" class="hover:text-glacierPrimary transition-colors">文章归档</RouterLink>
        <RouterLink to="/tags" class="hover:text-glacierPrimary transition-colors">全部标签</RouterLink>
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
