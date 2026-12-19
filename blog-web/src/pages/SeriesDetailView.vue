<template>
  <div class="view-enter max-w-3xl mx-auto space-y-9">
    <header class="page-heading space-y-3">
      <RouterLink
        to="/series"
        class="inline-flex items-center gap-1.5 text-sm text-inkMuted hover:text-glacierPrimary transition-colors"
      >
        <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" aria-hidden="true">
          <path d="M17 10H3m6-6-6 6 6 6" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
        <span>全部专栏</span>
      </RouterLink>
      <template v-if="series">
        <h1 class="text-3xl sm:text-4xl font-bold text-inkHeading tracking-tight break-words">
          {{ series.name }}
        </h1>
        <p v-if="series.intro" class="text-sm text-inkMuted leading-relaxed break-words">
          {{ series.intro }}
        </p>
        <p class="text-xs text-inkMuted">共 {{ series.chapterCount }} 章</p>
      </template>
    </header>

    <LoadState
      v-if="failure && failure.status !== 404"
      state="failed"
      @retry="detail.reload()"
    />
    <LoadState
      v-else-if="failure || (series && series.chapters.length === 0)"
      state="empty"
      empty-text="专栏不存在"
    />
    <div
      v-else-if="!series"
      class="space-y-8 py-8"
      role="status"
      aria-label="正在加载专栏"
    >
      <el-skeleton :rows="4" animated />
      <el-skeleton v-for="n in 3" :key="n" :rows="1" animated />
    </div>
    <section v-else class="space-y-5">
      <div class="flex items-baseline justify-between gap-3 pb-4 border-b border-slate-200">
        <h2 class="section-title text-xl font-semibold text-inkHeading">目录</h2>
        <span class="text-xs text-inkMuted">按顺序阅读</span>
      </div>
      <ol class="border-t border-slate-200">
        <li v-for="(chapter, index) in series.chapters" :key="chapter.id">
          <RouterLink
            :to="seriesChapterLink(chapter.slug, series.slug)"
            class="chapter-link group flex items-start gap-3 sm:gap-4 py-4 sm:py-5 border-b border-slate-200"
            :data-chapter-slug="chapter.slug"
          >
            <span
              class="chapter-number font-mono text-sm text-inkMuted shrink-0 text-center"
              data-chapter-number
            >
              {{ index + 1 }}
            </span>
            <span class="min-w-0 flex-1 text-base font-semibold text-inkHeading group-hover:text-glacierPrimary transition-colors break-words">
              {{ chapter.title }}
            </span>
            <span
              class="text-sm text-glacierPrimary opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all shrink-0"
              aria-hidden="true"
            >
              →
            </span>
          </RouterLink>
        </li>
      </ol>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { getSeriesDetail } from '../api/series'
import LoadState from '../components/LoadState.vue'
import { useFetch } from '../composables/useFetch'
import { seriesChapterLink } from '../composables/useSeriesNavigation'

const route = useRoute()

const slug = computed(() => String(route.params.slug ?? ''))
const detail = useFetch(slug, () => getSeriesDetail(slug.value))

/** 地址变化后、新专栏加载完成前，上一次的结果不能当作当前专栏显示。 */
const series = computed(() => {
  const data = detail.data.value
  return data && data.slug === slug.value ? data : null
})
const failure = computed(() => (series.value ? null : detail.error.value))
</script>

<style scoped>
.chapter-link {
  position: relative;
  isolation: isolate;
}
.chapter-link::before {
  content: "";
  position: absolute;
  inset: 2px -14px;
  z-index: -1;
  background: linear-gradient(110deg, #f6faff, #edf5ff);
  border-radius: 14px;
  opacity: 0;
  transition: opacity .24s;
}
.chapter-number {
  min-width: 1.75rem;
}
.chapter-link:is(:hover, :focus-visible)::before { opacity: 1; }
@media (max-width: 639px) {
  .chapter-link::before { inset-inline: -8px; }
}
</style>
