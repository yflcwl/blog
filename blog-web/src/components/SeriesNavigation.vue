<template>
  <nav
    v-if="valid"
    class="mt-10 space-y-4 min-w-0"
    aria-label="专栏章节导航"
    data-series-navigation
  >
    <div class="flex flex-wrap items-center justify-between gap-2">
      <RouterLink
        :to="goDirectory"
        class="action action-sm action-quiet"
        data-series-directory
      >
        <PageArrow previous />
        <span>返回目录</span>
      </RouterLink>
      <span v-if="series" class="text-xs text-inkMuted break-words max-w-full">
        {{ series.name }}
        <template v-if="!isOnlyChapter"> · 第 {{ currentIndex + 1 }} / {{ series.chapters.length }} 章</template>
      </span>
    </div>

    <div
      v-if="!isOnlyChapter && (prev || next)"
      class="grid grid-cols-1 sm:grid-cols-2 gap-4"
      data-series-chapters
    >
      <RouterLink
        v-if="prev && prevLink"
        :to="prevLink"
        class="text-left p-4 rounded-2xl bg-white/60 hover:bg-white/95 border border-slate-200/70 hover:border-glacierPrimary/40 active:scale-[0.99] transition-all group min-w-0"
        data-series-prev
      >
        <div class="text-xs text-inkMuted mb-1 inline-flex items-center gap-1">
          <PageArrow previous />
          <span>上一章</span>
        </div>
        <div class="text-sm font-semibold text-inkHeading group-hover:text-glacierPrimary transition-colors line-clamp-2 break-words">
          {{ prev.title }}
        </div>
      </RouterLink>
      <div v-else-if="next" class="hidden sm:block" aria-hidden="true"></div>

      <RouterLink
        v-if="next && nextLink"
        :to="nextLink"
        class="text-left sm:text-right p-4 rounded-2xl bg-white/60 hover:bg-white/95 border border-slate-200/70 hover:border-glacierPrimary/40 active:scale-[0.99] transition-all group min-w-0"
        data-series-next
      >
        <div class="text-xs text-inkMuted mb-1 inline-flex items-center gap-1 sm:justify-end">
          <span>下一章</span>
          <PageArrow />
        </div>
        <div class="text-sm font-semibold text-inkHeading group-hover:text-glacierPrimary transition-colors line-clamp-2 break-words">
          {{ next.title }}
        </div>
      </RouterLink>
    </div>
  </nav>
</template>

<script setup lang="ts">
import { watch } from 'vue'
import { RouterLink } from 'vue-router'
import PageArrow from './PageArrow.vue'
import { useSeriesNavigation } from '../composables/useSeriesNavigation'

const props = defineProps<{
  seriesSlug?: string | null
  postId?: string | null
}>()

/** 上下文变为有效或失效时通知父组件，便于决定是否保留文章原有的前后篇导航。 */
const emit = defineEmits<{
  'valid-change': [valid: boolean]
}>()

const {
  valid,
  series,
  currentIndex,
  prev,
  next,
  prevLink,
  nextLink,
  isOnlyChapter,
  goDirectory,
} = useSeriesNavigation(
  () => props.seriesSlug,
  () => props.postId,
)

watch(valid, (value) => {
  emit('valid-change', value)
})
</script>
