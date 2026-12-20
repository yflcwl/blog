<template>
  <div class="view-enter space-y-6">
    <div class="lg:max-w-[760px] lg:mx-auto flex items-center">
      <button
        type="button"
        class="action action-quiet group"
        data-ripple="none"
        @click="$emit('return')"
      >
        <el-icon class="group-hover:-translate-x-0.5 transition-transform"><ArrowLeft /></el-icon>
        <span>返回</span>
      </button>
    </div>

    <!-- 正文居中；目录绝对定位贴在正文右侧边缘外侧 -->
    <div class="relative lg:max-w-[760px] lg:mx-auto">
      <article
        ref="articleElement"
        class="w-full break-words"
      >
        <header class="article-header space-y-5 pb-7 border-b border-blue-100">
          <div class="flex flex-wrap items-center gap-2.5 text-xs">
            <span class="font-mono text-inkMuted">{{ formatDate(post.publishedAt) }}</span>
            <span class="text-slate-300">·</span>
            <span class="font-mono text-inkMuted">阅读约 {{ post.readMinutes }} 分钟</span>
          </div>
          <h1 :data-post-title="post.slug" class="text-2xl sm:text-4xl font-bold text-inkHeading leading-snug tracking-tight">
            {{ post.title }}
          </h1>
          <div v-if="post.tags.length" class="flex flex-wrap gap-2 pt-1">
            <RouterLink
              v-for="tag in post.tags"
              :key="tag"
              :to="{ name: 'tags', query: { tag } }"
              class="text-xs px-2.5 py-1 rounded-full bg-white/75 border border-blue-100 hover:bg-blue-50 hover:border-blue-300 text-blue-700 transition-colors"
            >
              # {{ tag }}
            </RouterLink>
          </div>
        </header>

        <div class="prose-glacier pt-6" v-html="post.contentHtml"></div>

        <div class="mt-12 pt-8 border-t border-slate-200/70 flex flex-wrap items-center justify-center gap-2.5">
          <el-button
            :type="like.liked.value ? 'primary' : 'default'"
            size="large"
            :disabled="like.pending.value"
            @click="like.toggle"
          >
            <!-- 状态变化时重新创建这个元素，让放大的动画再播放一次 -->
            <span :key="like.likes.value" class="text-base like-pop">{{ like.liked.value ? '♥' : '♡' }}</span>
            <span class="text-sm font-medium ml-1">{{ like.liked.value ? '已喜欢' : '喜欢这篇' }}</span>
            <span
              class="font-mono text-xs px-2 py-0.5 rounded-full ml-2"
              :class="like.liked.value ? 'bg-white/20' : 'bg-neutral-100 text-inkBody'"
            >
              {{ like.likes.value }}
            </span>
          </el-button>
          <FavoriteButton :post-id="post.id" />
        </div>

        <SeriesNavigation
          :series-slug="seriesSlug"
          :post-id="post.id"
          @valid-change="seriesNavValid = $event"
        />

        <nav v-if="!seriesNavValid && (newer || older)" class="mt-10 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <RouterLink
            v-if="newer"
            :to="{ name: 'post', params: { slug: newer.slug } }"
            class="text-left p-4 rounded-2xl bg-white/60 hover:bg-white/95 border border-slate-200/70 hover:border-glacierPrimary/40 active:scale-[0.99] transition-all group"
          >
            <div class="text-xs text-inkMuted mb-1 inline-flex items-center gap-1">
              <PageArrow previous />
              <span>上一篇</span>
            </div>
            <div class="text-sm font-semibold text-inkHeading group-hover:text-glacierPrimary transition-colors line-clamp-1">
              {{ newer.title }}
            </div>
          </RouterLink>
          <div v-else></div>
          <RouterLink
            v-if="older"
            :to="{ name: 'post', params: { slug: older.slug } }"
            class="text-left sm:text-right p-4 rounded-2xl bg-white/60 hover:bg-white/95 border border-slate-200/70 hover:border-glacierPrimary/40 active:scale-[0.99] transition-all group"
          >
            <div class="text-xs text-inkMuted mb-1 inline-flex items-center gap-1">
              <span>下一篇</span>
              <PageArrow />
            </div>
            <div class="text-sm font-semibold text-inkHeading group-hover:text-glacierPrimary transition-colors line-clamp-1">
              {{ older.title }}
            </div>
          </RouterLink>
        </nav>

        <CommentSection :post-id="post.id" />
      </article>

      <aside
        v-if="headings.length"
        class="hidden min-[1400px]:block absolute inset-y-0 left-full ml-8 w-60"
      >
        <div class="sticky top-28">
          <TableOfContents :headings="headings" :active-id="activeId" @select="scrollToHeading" />
        </div>
      </aside>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { ArrowLeft } from '@element-plus/icons-vue'
import type { PostDetail } from '../api/posts'
import TableOfContents from '../components/TableOfContents.vue'
import PageArrow from './PageArrow.vue'
import CommentSection from '../components/CommentSection.vue'
import FavoriteButton from './FavoriteButton.vue'
import SeriesNavigation from './SeriesNavigation.vue'
import { useCodeBlocks } from '../composables/useCodeBlocks'
import { useLike } from '../composables/useLike'
import { readHeadings, useScrollSpy, type Heading } from '../composables/useScrollSpy'
import { formatDate } from '../utils/formatDate'

const props = defineProps<{
  post: PostDetail
  seriesSlug?: string | null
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
const seriesNavValid = ref(false)
</script>

<style scoped>
.article-header h1 {
  line-height: 1.42;
  text-wrap: balance;
}
</style>
