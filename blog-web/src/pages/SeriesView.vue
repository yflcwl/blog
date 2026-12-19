<template>
  <div class="view-enter max-w-3xl mx-auto space-y-8">
    <header class="page-heading space-y-2">
      <h1 class="text-3xl sm:text-4xl font-bold text-inkHeading tracking-tight">专栏</h1>
      <p class="text-sm text-inkMuted">按顺序阅读系列文章</p>
    </header>

    <LoadState
      v-if="!seriesList.data.value && seriesList.error.value"
      state="failed"
      @retry="seriesList.reload()"
    />
    <div
      v-else-if="!seriesList.data.value"
      class="space-y-8 py-8"
      role="status"
      aria-label="正在加载专栏"
    >
      <el-skeleton v-for="n in 2" :key="n" :rows="3" animated />
    </div>
    <LoadState
      v-else-if="seriesList.data.value.length === 0"
      state="empty"
      empty-text="还没有专栏"
    />
    <div v-else class="border-t border-slate-200">
      <RouterLink
        v-for="item in seriesList.data.value"
        :key="item.id"
        :to="seriesDirectoryLink(item.slug)"
        class="series-link group block py-6 sm:py-8 border-b border-slate-200"
        :data-series-slug="item.slug"
      >
        <div class="flex items-center gap-1.5 sm:gap-2 text-xs sm:text-[13px] text-inkMuted mb-2.5">
          <span class="category">专栏</span>
          <span aria-hidden="true">·</span>
          <span>共 {{ item.chapterCount }} 章</span>
        </div>
        <h2 class="text-lg sm:text-[21px] font-semibold leading-snug text-inkHeading group-hover:text-glacierPrimary transition-colors break-words">
          {{ item.name }}
        </h2>
        <p
          v-if="item.intro"
          class="mt-2 text-sm sm:text-[15px] text-[#52647b] leading-relaxed line-clamp-2 break-words"
        >
          {{ item.intro }}
        </p>
      </RouterLink>
    </div>
  </div>
</template>

<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { getSeriesList } from '../api/series'
import LoadState from '../components/LoadState.vue'
import { useFetch } from '../composables/useFetch'
import { seriesDirectoryLink } from '../composables/useSeriesNavigation'

const seriesList = useFetch(() => 0, getSeriesList)
</script>

<style scoped>
.series-link {
  position: relative;
  isolation: isolate;
}
.series-link::before {
  content: "";
  position: absolute;
  inset: 3px -18px;
  z-index: -1;
  background: linear-gradient(110deg, #f6faff, #edf5ff);
  border-radius: 16px;
  opacity: 0;
  transition: opacity .24s;
}
.category {
  font-size: 12px;
  padding: 3px 9px;
  color: #2059bd;
  background: #ebf3ff;
  border-radius: 6px;
}
.series-link:is(:hover, :focus-visible)::before { opacity: 1; }
@media (max-width: 639px) {
  .series-link::before { inset-inline: -10px; }
}
</style>
