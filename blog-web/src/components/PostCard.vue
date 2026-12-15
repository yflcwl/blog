<template>
  <RouterLink
    :to="{ name: 'post', params: { slug: post.slug } }"
    class="glass-card rounded-3xl p-6 sm:p-7 h-full flex flex-col justify-between gap-5 group"
  >
    <div class="space-y-3.5">
      <div class="flex items-center justify-between gap-2">
        <span
          class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium"
          :class="category.pillClass"
        >
          <span class="w-1.5 h-1.5 rounded-full" :class="category.dotClass"></span>
          {{ category.label }}
        </span>
        <span
          v-if="extraTagCount > 0"
          class="font-mono text-[11px] text-inkMuted"
        >
          +{{ extraTagCount }}
        </span>
      </div>

      <h3
        class="text-lg sm:text-[19px] font-bold text-inkHeading group-hover:text-glacierPrimary transition-colors leading-snug tracking-tight"
      >
        {{ post.title }}
      </h3>

      <p class="text-sm text-inkBody leading-relaxed line-clamp-2">{{ post.excerpt }}</p>
    </div>

    <div class="pt-3.5 border-t border-slate-200/55 flex items-center justify-between text-xs font-mono text-inkMuted">
      <span>{{ formatDate(post.publishedAt) }}</span>
      <span class="inline-flex items-center gap-2">
        <span v-if="post.readMinutes > 0">约 {{ post.readMinutes }} 分钟</span>
        <span
          class="text-glacierPrimary opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all font-sans"
          aria-hidden="true"
        >
          →
        </span>
      </span>
    </div>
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
