<template>
  <RouterLink
    :to="{ name: 'post', params: { slug: post.slug } }"
    class="glass-card rounded-3xl p-6 sm:p-7 flex flex-col justify-between gap-5 group"
  >
    <div class="space-y-3">
      <div>
        <span
          v-if="post.categoryName"
          class="inline-block px-2.5 py-0.5 rounded-full bg-glacierSecondary/20 text-[#0F5257] text-xs font-medium"
        >
          {{ post.categoryName }}
        </span>
      </div>
      <h3 class="font-serif text-lg sm:text-xl font-semibold text-inkHeading group-hover:text-glacierPrimary transition-colors leading-snug">
        {{ post.title }}
      </h3>
      <p class="text-sm text-inkBody leading-relaxed line-clamp-2">{{ post.excerpt }}</p>
    </div>
    <div class="pt-3 border-t border-slate-200/60 flex items-center justify-between text-xs font-mono text-inkMuted">
      <span>{{ formatDate(post.publishedAt) }}</span>
      <span v-if="post.readMinutes > 0">约 {{ post.readMinutes }} 分钟</span>
    </div>
  </RouterLink>
</template>

<script setup lang="ts">
import { RouterLink } from 'vue-router'
import type { PostSummary } from '../api/posts'
import { formatDate } from '../utils/formatDate'

defineProps<{
  post: PostSummary
}>()
</script>
