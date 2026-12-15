<template>
  <div class="view-enter max-w-3xl mx-auto space-y-8">
    <!-- 无白框编辑风页头 -->
    <header class="pt-2 sm:pt-4 space-y-2">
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

    <!-- 每年一个区块：大号淡色年份，下面是带时间轴的文章列表 -->
    <section v-else class="glass-panel rounded-3xl p-6 sm:p-10 space-y-12">
      <div v-for="group in archive.data.value" :key="group.year" class="relative">
        <div class="font-mono text-5xl sm:text-6xl font-bold text-glacierPrimary/12 select-none leading-none mb-5">
          {{ group.year }}
        </div>
        <div
          v-for="month in group.months"
          :key="month.month"
          class="relative ml-2 pl-7 space-y-3"
          :class="month === group.months[0] ? '' : 'mt-3'"
        >
          <div class="absolute left-0 top-2 bottom-2 w-[1px] bg-gradient-to-b from-glacierPrimary/75 to-glacierSecondary/60"></div>
          <RouterLink
            v-for="post in month.posts"
            :key="post.id"
            :to="{ name: 'post', params: { slug: post.slug } }"
            class="relative group flex items-center justify-between gap-3 px-4 py-3.5 rounded-2xl bg-white/50 hover:bg-white/92 border border-white/85 hover:border-glacierPrimary/35 hover:translate-x-1 active:scale-[0.995] transition-all"
          >
            <span
              class="absolute -left-[32.5px] top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-glacierSecondary ring-4 ring-white/90 group-hover:bg-glacierPrimary group-hover:scale-110 transition-all"
              style="box-shadow: 0 0 10px rgba(102, 212, 200, 0.65)"
            ></span>
            <span class="flex items-baseline gap-4 min-w-0">
              <span class="font-mono text-xs text-inkMuted shrink-0">{{ formatMonthDay(post.publishedAt) }}</span>
              <span class="text-base font-semibold text-inkHeading group-hover:text-glacierPrimary transition-colors truncate">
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
import LoadState from '../components/LoadState.vue'
import { useFetch } from '../composables/useFetch'
import { formatMonthDay } from '../utils/formatDate'

const archive = useFetch(() => 0, getArchive)
</script>
