<template>
  <AuroraBackground v-if="backdrop" :mode="backdrop" />
  <component :is="layout" />
</template>

<script setup lang="ts">
import { computed, watch } from 'vue'
import { useRoute } from 'vue-router'
import AuroraBackground from './components/AuroraBackground.vue'
import AdminLayout from './layouts/AdminLayout.vue'
import BlogLayout from './layouts/BlogLayout.vue'
import { useSiteStore } from './stores/site'
import { clearArticleMeta } from './utils/pageMeta'
import { pageTitle } from './utils/pageTitle'

const route = useRoute()
const backdrop = computed(() => {
  if (route.name === 'home' || route.name === 'post') return route.name
  if (['login', 'register', 'admin-login'].includes(String(route.name))) return 'auth'
})
const site = useSiteStore()
const layout = computed(() => (route.meta.admin ? AdminLayout : BlogLayout))

// 切换页面或站名取回之后更新标签页的标题。文章页的标题是文章的标题，由文章页在文章加载后设置。
watch(
  [() => route.fullPath, () => site.site.name],
  () => {
    if (route.name !== 'post') {
      document.title = pageTitle(route.meta.title, site.site.name) || 'Blog'
      clearArticleMeta()
    }
  },
  { immediate: true },
)
</script>
