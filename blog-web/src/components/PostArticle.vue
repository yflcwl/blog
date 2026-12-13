<template>
  <div class="view-enter space-y-6">
    <div class="flex items-center justify-between">
      <button
        type="button"
        class="inline-flex items-center gap-2 px-4 py-2 rounded-full glass-panel hover:bg-white text-xs sm:text-sm font-medium text-inkHeading hover:text-glacierPrimary transition-all cursor-pointer"
        @click="$emit('return')"
      >
        ← 返回列表
      </button>
      <span class="font-mono text-xs text-inkMuted hidden sm:inline">
        {{ formatDate(post.publishedAt) }} · 阅读约 {{ post.readMinutes }} 分钟
      </span>
    </div>

    <!-- 左侧阅读纸页，右侧悬浮目录（窄屏隐藏） -->
    <div class="flex flex-col lg:flex-row items-start justify-center gap-8">
      <article ref="articleElement" class="w-full lg:max-w-[740px] glass-reading-paper rounded-3xl px-6 sm:px-11 py-8 sm:py-12">
        <header class="space-y-4 pb-8 border-b border-slate-200/70">
          <div class="flex flex-wrap items-center gap-2.5 text-xs">
            <span
              v-if="post.categoryName"
              class="px-3 py-1 rounded-full bg-glacierSecondary/20 text-[#0F5257] font-medium"
            >
              {{ post.categoryName }}
            </span>
            <span class="font-mono text-inkMuted">{{ formatDate(post.publishedAt) }}</span>
            <span class="text-slate-300">·</span>
            <span class="font-mono text-inkMuted">阅读约 {{ post.readMinutes }} 分钟</span>
          </div>
          <h1 class="font-serif text-2xl sm:text-3xl font-semibold text-inkHeading leading-snug tracking-tight">
            {{ post.title }}
          </h1>
          <div v-if="post.tags.length" class="flex flex-wrap gap-2 pt-1">
            <RouterLink
              v-for="tag in post.tags"
              :key="tag"
              :to="{ name: 'tags', query: { tag } }"
              class="text-xs px-2.5 py-0.5 rounded-full bg-slate-100/80 hover:bg-glacierPrimary/10 hover:text-glacierPrimary text-inkMuted transition-colors"
            >
              # {{ tag }}
            </RouterLink>
          </div>
        </header>

        <div class="prose-glacier pt-8" v-html="post.contentHtml"></div>

        <div class="mt-12 pt-8 border-t border-slate-200/70 flex flex-col items-center gap-2.5">
          <button
            type="button"
            class="inline-flex items-center gap-2.5 px-6 py-2.5 rounded-full border transition-all cursor-pointer disabled:opacity-70"
            :class="
              like.liked.value
                ? 'bg-glacierPrimary text-white border-transparent shadow-md'
                : 'bg-white/90 hover:bg-white text-inkHeading border-slate-200/80 hover:border-glacierPrimary/50 shadow-sm'
            "
            :disabled="like.pending.value"
            @click="like.toggle"
          >
            <!-- 状态变化时重新创建这个元素，让放大的动画再播放一次 -->
            <span :key="like.likes.value" class="text-base like-pop">{{ like.liked.value ? '♥' : '♡' }}</span>
            <span class="text-sm font-medium">{{ like.liked.value ? '已喜欢' : '喜欢这篇' }}</span>
            <span
              class="font-mono text-xs px-2 py-0.5 rounded-full"
              :class="like.liked.value ? 'bg-white/20' : 'bg-glacierSecondary/20 text-[#0F5257]'"
            >
              {{ like.likes.value }}
            </span>
          </button>
        </div>

        <nav v-if="newer || older" class="mt-10 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <RouterLink
            v-if="newer"
            :to="{ name: 'post', params: { slug: newer.slug } }"
            class="text-left p-4 rounded-2xl bg-white/70 hover:bg-white border border-slate-200/70 hover:border-glacierPrimary/40 transition-all group"
          >
            <div class="text-xs text-inkMuted mb-1">← 上一篇</div>
            <div class="font-serif text-sm font-medium text-inkHeading group-hover:text-glacierPrimary line-clamp-1">
              {{ newer.title }}
            </div>
          </RouterLink>
          <div v-else></div>
          <RouterLink
            v-if="older"
            :to="{ name: 'post', params: { slug: older.slug } }"
            class="text-left sm:text-right p-4 rounded-2xl bg-white/70 hover:bg-white border border-slate-200/70 hover:border-glacierPrimary/40 transition-all group"
          >
            <div class="text-xs text-inkMuted mb-1">下一篇 →</div>
            <div class="font-serif text-sm font-medium text-inkHeading group-hover:text-glacierPrimary line-clamp-1">
              {{ older.title }}
            </div>
          </RouterLink>
        </nav>
      </article>

      <aside v-if="headings.length" class="hidden lg:block w-60 sticky top-24 shrink-0">
        <TableOfContents :headings="headings" :active-id="activeId" @select="scrollToHeading" />
      </aside>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import type { PostDetail } from '../api/posts'
import TableOfContents from '../components/TableOfContents.vue'
import { useCodeBlocks } from '../composables/useCodeBlocks'
import { useLike } from '../composables/useLike'
import { readHeadings, useScrollSpy, type Heading } from '../composables/useScrollSpy'
import { formatDate } from '../utils/formatDate'

const props = defineProps<{
  post: PostDetail
}>()

defineEmits<{
  return: []
}>()

const articleElement = ref<HTMLElement | null>(null)
const contentHtml = computed(() => props.post.contentHtml)

useCodeBlocks(articleElement, contentHtml)

const { activeId, update: updateScrollSpy } = useScrollSpy(articleElement)
const headings = ref<Heading[]>([])

watch(
  contentHtml,
  async () => {
    // 等正文显示到页面上之后再读取其中的标题
    await nextTick()
    headings.value = articleElement.value ? readHeadings(articleElement.value) : []
    updateScrollSpy()
  },
  { immediate: true },
)

function scrollToHeading(id: string) {
  // 标题上方预留的空间在 .prose-glacier h2 的 scroll-margin-top 中，标题不会被悬浮导航栏挡住
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

const like = useLike(
  computed(() => ({
    id: props.post.id,
    likes: props.post.likes,
  })),
)

// 接口中 prev 是发布时间更早的一篇，next 是更晚的一篇。列表从新到旧排列，“上一篇”指列表中排在上面的一篇。
const newer = computed(() => props.post.next)
const older = computed(() => props.post.prev)
</script>
