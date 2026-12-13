<template>
  <button
    type="button"
    class="px-4 py-1.5 rounded-full text-xs sm:text-sm font-medium whitespace-nowrap transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-white/70"
    :class="active ? 'bg-glacierPrimary text-white shadow-sm' : 'bg-white/70 hover:bg-white text-inkBody border border-white/90'"
  >
    <slot></slot>
  </button>
</template>

<script setup lang="ts">
// 分类筛选和翻页共用的胶囊按钮
defineProps<{
  active?: boolean
  disabled?: boolean
}>()
</script>
