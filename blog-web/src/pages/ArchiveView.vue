<template>
  <div class="view-enter max-w-3xl mx-auto space-y-8">
    <header class="page-heading space-y-2">
      <OrbitArt />
      <h1 class="text-3xl sm:text-4xl font-bold text-inkHeading tracking-tight">文章归档</h1>
      <p class="text-sm text-inkMuted">按时间顺序记录的每一篇思考</p>
    </header>

    <LoadState
      v-if="!archive.data.value && archive.error.value"
      state="failed"
      @retry="archive.reload()"
    />
    <LoadState
      v-else-if="archive.data.value && archive.data.value.length === 0"
      state="empty"
      empty-text="还没有文章"
    />

    <section v-else-if="archive.data.value" class="space-y-12">
      <div v-for="group in archive.data.value" :key="group.year" class="relative">
        <div class="section-title text-2xl font-semibold text-inkHeading select-none leading-none mb-5">
          {{ group.year }}
        </div>
        <div
          v-for="month in group.months"
          :key="month.month"
          class="border-t border-slate-200"
        >
          <RouterLink
            v-for="post in month.posts"
            :key="post.id"
            :to="{ name: 'post', params: { slug: post.slug } }"
            class="group flex items-center justify-between gap-3 py-5 border-b border-slate-100"
          >
            <span class="flex items-baseline gap-6 min-w-0">
              <span class="font-mono text-xs text-inkMuted shrink-0">{{ formatMonthDay(post.publishedAt) }}</span>
              <span class="text-base font-semibold text-inkHeading group-hover:text-glacierPrimary truncate">
                {{ post.title }}
              </span>
            </span>
            <span
              class="text-xs text-glacierPrimary opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all shrink-0"
              aria-hidden="true"
            >
              →
            </span>
          </RouterLink>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { getArchive } from '../api/archive'
import OrbitArt from '../components/hero/OrbitArt.vue'
import LoadState from '../components/LoadState.vue'
import { useFetch } from '../composables/useFetch'
import { formatMonthDay } from '../utils/formatDate'

const archive = useFetch(() => 0, getArchive)
</script>
