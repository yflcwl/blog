<template>
  <RouterLink
    :to="{ name: 'post', params: { slug: post.slug } }"
    class="post-link group block py-6 sm:py-8 border-b border-slate-200"
  >
    <div class="flex flex-wrap items-center gap-1.5 sm:gap-2 text-xs sm:text-[13px] text-inkMuted mb-2.5">
      <span v-if="post.featured" class="text-glacierPrimary font-semibold shrink-0">置顶</span>
      <time v-if="post.publishedAt" :datetime="post.publishedAt" class="tabular-nums shrink-0">
        {{ formatDate(post.publishedAt) }}
      </time>
      <span v-if="post.publishedAt" aria-hidden="true" class="shrink-0">·</span>
      <span
        v-for="tag in categories"
        :key="tag.label"
        class="category whitespace-nowrap"
        :class="tag.tone"
      >{{ tag.label }}</span>
      <template v-if="post.readMinutes > 0">
        <span aria-hidden="true" class="shrink-0">·</span>
        <span class="shrink-0">约 {{ post.readMinutes }} 分钟</span>
      </template>
    </div>
    <h3 :data-post-title="post.slug" class="text-lg sm:text-[21px] font-semibold leading-snug text-inkHeading group-hover:text-glacierPrimary transition-colors break-words">
      {{ post.title }}
    </h3>
    <p v-if="post.excerpt" class="mt-2 text-sm sm:text-[15px] text-[#52647b] leading-relaxed line-clamp-2 break-words">
      {{ post.excerpt }}
    </p>
  </RouterLink>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import type { PostSummary } from '../api/posts'
import { getCategoryBadges } from '../utils/categoryStyle'
import { formatDate } from '../utils/formatDate'

const props = defineProps<{
  post: PostSummary
}>()

const categories = computed(() => getCategoryBadges(props.post.tags))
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
.post-link:is(:hover, :focus-visible)::before { opacity: 1; }
@media (max-width: 639px) {
  .post-link::before { inset-inline: -10px; }
}
</style>
