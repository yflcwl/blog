<template>
  <div class="view-enter max-w-xl mx-auto">
    <div class="glass-panel rounded-3xl p-10 sm:p-14 text-center space-y-5">
      <p class="font-mono text-6xl font-bold text-glacierPrimary">404</p>
      <h1 class="text-xl font-bold text-inkHeading">页面不存在</h1>
      <p class="text-sm text-inkMuted">你访问的页面可能已被移动或删除。</p>
      <RouterLink
        to="/"
        class="inline-flex items-center gap-2 rounded-full brand-gradient text-white font-medium px-6 py-2.5 text-sm shadow-sm transition hover:opacity-95"
      >
        回到首页
      </RouterLink>
    </div>
  </div>
</template>

<script setup lang="ts">
import { RouterLink } from 'vue-router'
</script>
