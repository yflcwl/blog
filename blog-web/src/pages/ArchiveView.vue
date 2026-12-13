<template>
  <div class="view-enter max-w-3xl mx-auto space-y-8">
    <section class="glass-panel rounded-3xl p-7 sm:p-9 space-y-2">
      <h1 class="font-serif text-2xl sm:text-3xl font-semibold text-inkHeading">文章归档</h1>
    </section>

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
        <div class="font-mono text-5xl sm:text-6xl font-bold text-glacierPrimary/10 select-none leading-none mb-4">
          {{ group.year }}
        </div>
        <div
          v-for="month in group.months"
          :key="month.month"
          class="relative ml-2 pl-7 space-y-3"
          :class="month === group.months[0] ? '' : 'mt-3'"
        >
          <div class="absolute left-0 top-2 bottom-2 w-[1px] bg-gradient-to-b from-glacierPrimary to-glacierSecondary opacity-70"></div>
          <RouterLink
            v-for="post in month.posts"
            :key="post.id"
            :to="{ name: 'post', params: { slug: post.slug } }"
            class="relative group flex items-center justify-between gap-2 p-4 rounded-2xl bg-white/55 hover:bg-white/95 border border-white/85 hover:border-glacierPrimary/35 transition-all"
          >
            <span
              class="absolute -left-[32.5px] top-6 w-2.5 h-2.5 rounded-full bg-glacierSecondary ring-4 ring-white/90 group-hover:bg-glacierPrimary transition-colors"
              style="box-shadow: 0 0 10px rgba(102, 212, 200, 0.7)"
            ></span>
            <span class="flex items-baseline gap-3.5 min-w-0">
              <span class="font-mono text-xs text-inkMuted shrink-0">{{ formatMonthDay(post.publishedAt) }}</span>
              <span class="font-serif text-base font-medium text-inkHeading group-hover:text-glacierPrimary transition-colors truncate">
                {{ post.title }}
              </span>
            </span>
            <span
              v-if="post.categoryName"
              class="text-xs px-2.5 py-0.5 rounded-full bg-glacierSecondary/20 text-[#0F5257] self-start sm:self-auto shrink-0"
            >
              {{ post.categoryName }}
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
