<template>
  <div class="view-enter max-w-3xl mx-auto">
    <header class="page-heading">
      <OrbitArt />
      <h1 class="text-3xl sm:text-4xl font-bold text-inkHeading tracking-tight">关于</h1>
    </header>
    <section class="mt-8 pt-8 border-t border-slate-200 space-y-5">
      <h2 v-if="site.site.author || site.site.name" class="text-xl font-semibold text-inkHeading">
        {{ site.site.author || site.site.name }}
      </h2>
      <p class="leading-loose whitespace-pre-line break-words">
        {{ site.site.about || site.site.intro || '欢迎来到我的博客。' }}
      </p>
    </section>
  </div>
</template>

<script setup lang="ts">
import OrbitArt from '../components/hero/OrbitArt.vue'
import { useSiteStore } from '../stores/site'

const site = useSiteStore()
</script>
