<template>
  <div
    v-if="isOpen"
    class="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4"
    role="dialog"
    aria-label="搜索文章"
  >
    <div class="absolute inset-0 bg-[#E6F4FA]/55 backdrop-blur-md" @click="close"></div>
    <div class="relative w-full max-w-xl glass-reading-paper rounded-3xl overflow-hidden shadow-2xl border border-white">
      <div class="flex items-center gap-3 px-5 py-4 border-b border-slate-200/70">
        <svg class="w-5 h-5 text-glacierPrimary shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="2"
            d="M21 21l-4.35-4.35m1.85-5.15a7 7 0 11-14 0 7 7 0 0114 0z"
          />
        </svg>
        <input
          ref="inputElement"
          :value="keyword"
          type="text"
          placeholder="搜索文章标题、摘要或标签..."
          class="w-full bg-transparent text-sm sm:text-base text-inkHeading placeholder:text-inkMuted/75 focus:outline-none"
          @input="onInput"
        />
        <button
          type="button"
          class="font-mono text-[11px] px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200/80 text-inkMuted cursor-pointer"
          @click="close"
        >
          ESC
        </button>
      </div>
      <div class="max-h-[56vh] overflow-y-auto p-3 space-y-1.5">
        <div v-if="failed" class="py-10 text-center text-sm text-inkMuted">搜索失败，请稍后再试</div>
        <div v-else-if="results.length === 0" class="py-10 text-center text-sm text-inkMuted">没有找到相关文章</div>
        <button
          v-for="post in results"
          :key="post.id"
          type="button"
          data-search-result
          class="w-full text-left p-3.5 rounded-2xl hover:bg-glacierPrimary/10 transition-colors cursor-pointer group"
          @click="select(post)"
        >
          <div class="flex items-center justify-between gap-2 mb-1">
            <span
              class="font-serif text-sm font-semibold text-inkHeading group-hover:text-glacierPrimary"
              v-html="highlight(post.title)"
            ></span>
            <span class="font-mono text-[11px] text-inkMuted shrink-0">{{ formatDate(post.publishedAt) }}</span>
          </div>
          <p class="text-xs text-inkMuted line-clamp-1" v-html="highlight(post.excerpt)"></p>
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { getPosts, type PostSummary } from '../api/posts'
import { searchPosts } from '../api/search'
import { useSearchModal } from '../composables/useSearchModal'
import { formatDate } from '../utils/formatDate'
import { highlightMatches } from '../utils/searchHighlight'

/** 停止输入这么多时间之后再请求，连续输入时不逐个字符地请求。 */
const SEARCH_DELAY_MS = 250

const emit = defineEmits<{
  /** 读者选中了一篇搜索结果。 */
  select: [post: PostSummary]
}>()

const { isOpen, close } = useSearchModal()

const inputElement = ref<HTMLInputElement | null>(null)
const keyword = ref('')
const results = ref<PostSummary[]>([])
const failed = ref(false)
let searchTimer: number | undefined
// 请求序号：响应返回时如果关键词已经变了，这次的结果就丢弃
let request = 0

/** 按当前的关键词请求。没有关键词时列出最新的文章，和原型打开弹窗时的显示一致。 */
async function runSearch() {
  const current = ++request
  const text = keyword.value.trim()
  try {
    const found = text ? await searchPosts(text) : (await getPosts({ page: 1 })).list
    if (current === request) {
      results.value = found
      failed.value = false
    }
  } catch {
    if (current === request) {
      failed.value = true
    }
  }
}

function onInput(event: Event) {
  keyword.value = (event.target as HTMLInputElement).value
  window.clearTimeout(searchTimer)
  searchTimer = window.setTimeout(() => {
    void runSearch()
  }, SEARCH_DELAY_MS)
}

function highlight(text: string) {
  // 这段 HTML 只包含转义后的文字和高亮标记
  return highlightMatches(text, keyword.value.trim())
}

function select(post: PostSummary) {
  close()
  emit('select', post)
}

function onKeydown(event: KeyboardEvent) {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault()
    isOpen.value = true
  } else if (event.key === 'Escape') {
    close()
  }
}

// 打开时清空上次的输入，把光标放进输入框，并列出最新的文章
watch(isOpen, async (open) => {
  if (!open) {
    return
  }
  window.clearTimeout(searchTimer)
  keyword.value = ''
  await nextTick()
  inputElement.value?.focus()
  await runSearch()
})

onMounted(() => {
  document.addEventListener('keydown', onKeydown)
})
onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKeydown)
  window.clearTimeout(searchTimer)
})
</script>
