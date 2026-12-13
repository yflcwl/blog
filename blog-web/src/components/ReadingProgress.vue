<template>
  <div
    class="fixed top-0 left-0 right-0 h-[2px] z-50 pointer-events-none transition-opacity duration-300"
    :class="route.name === 'post' ? 'opacity-100' : 'opacity-0'"
  >
    <div class="h-full brand-gradient transition-[width] duration-100" :style="{ width: percent + '%' }"></div>
  </div>
</template>

<script setup lang="ts">
// 顶部的阅读进度条，只在文章页显示
import { useRoute } from 'vue-router'
import { useReadingProgress } from '../composables/useReadingProgress'

const route = useRoute()
const { percent } = useReadingProgress()
</script>
