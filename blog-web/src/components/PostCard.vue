<template>
  <RouterLink
    :to="{ name: 'post', params: { slug: post.slug } }"
    class="post-link group flex items-start gap-4 sm:gap-10 py-6 sm:py-8 border-b border-slate-200"
  >
    <div class="flex-1 min-w-0">
      <div class="flex items-center gap-1.5 sm:gap-2 text-xs sm:text-[13px] text-inkMuted mb-2.5">
        <span v-if="post.featured" class="text-glacierPrimary font-semibold shrink-0">置顶</span>
        <time v-if="post.publishedAt" :datetime="post.publishedAt" class="tabular-nums shrink-0">
          {{ formatDate(post.publishedAt) }}
        </time>
        <span v-if="post.publishedAt" aria-hidden="true">·</span>
        <span class="category truncate" :class="category.tone">{{ category.label }}</span>
        <span v-if="extraTagCount > 0">+{{ extraTagCount }}</span>
        <template v-if="post.readMinutes > 0">
          <span aria-hidden="true">·</span>
          <span class="shrink-0">约 {{ post.readMinutes }} 分钟</span>
        </template>
      </div>
      <h3 class="text-lg sm:text-[21px] font-semibold leading-snug text-inkHeading group-hover:text-glacierPrimary transition-colors break-words">
        {{ post.title }}
      </h3>
      <p v-if="post.excerpt" class="mt-2 text-sm sm:text-[15px] text-[#52647b] leading-relaxed line-clamp-2 break-words">
        {{ post.excerpt }}
      </p>
    </div>
    <svg
      class="post-arrow"
      width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" aria-hidden="true"
    >
      <path d="M5 15 15 5M5 5h10v10" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
  </RouterLink>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import type { PostSummary } from '../api/posts'
import { getCategoryBadge } from '../utils/categoryStyle'
import { formatDate } from '../utils/formatDate'

const props = defineProps<{
  post: PostSummary
}>()

const category = computed(() => getCategoryBadge(props.post.tags))
const extraTagCount = computed(() => Math.max(0, (props.post.tags?.length ?? 0) - 1))
</script>

<style scoped>
.post-link {
  position: relative;
  isolation: isolate;
}
.post-link::before {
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
.category.mint { background: #e4f8f7; color: #127471; }
.category.tiffany { background: #edf0ff; color: #5254ae; }
.post-arrow {
  width: 36px;
  height: 36px;
  margin-top: 30px;
  padding: 8px;
  border-radius: 50%;
  color: #5579aa;
  background: #f2f7ff;
  transition: background .22s, color .22s, box-shadow .22s;
}
.post-link:is(:hover, :focus-visible)::before { opacity: 1; }
.post-link:is(:hover, :focus-visible) .post-arrow {
  background: var(--color-primary);
  color: white;
  box-shadow: 0 4px 14px #2464e433;
}
@media (prefers-reduced-motion: no-preference) {
  .post-arrow path { transition: transform .3s var(--ease-out-expo); }
  .post-link:hover path { transform: translate(1px, -1px); }
}
@media (max-width: 639px) {
  .post-link::before { inset-inline: -10px; }
  .post-arrow { width: 28px; height: 28px; padding: 5px; }
}
</style>
