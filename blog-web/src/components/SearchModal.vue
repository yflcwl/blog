<template>
  <el-dialog
    v-model="isOpen"
    :show-close="false"
    width="min(600px, 94vw)"
    class="search-dialog"
    :lock-scroll="true"
    :append-to-body="false"
    align-center
    @closed="onClosed"
  >
    <div class="flex items-center gap-3 px-1 pb-3 border-b border-slate-200/65">
      <el-icon class="text-glacierPrimary text-lg shrink-0"><Search /></el-icon>
      <el-input
        ref="inputElement"
        v-model="keyword"
        type="text"
        placeholder="搜索文章标题、摘要或标签..."
        class="flex-1"
        @input="onInput"
      />
      <span class="font-mono text-[11px] px-2 py-1 rounded-lg bg-slate-100/90 text-inkMuted shrink-0">ESC</span>
    </div>

    <div class="max-h-[56vh] overflow-y-auto mt-3 space-y-1">
      <div v-if="failed" class="py-10 text-center text-sm text-inkMuted">搜索失败，请稍后再试</div>
      <div v-else-if="results.length === 0" class="py-10 text-center text-sm text-inkMuted">没有找到相关文章</div>
      <button
        v-for="post in results"
        :key="post.id"
        type="button"
        data-search-result
        class="w-full text-left px-3.5 py-3 rounded-xl hover:bg-glacierPrimary/8 focus-visible:bg-glacierPrimary/8 active:bg-glacierPrimary/12 transition-colors cursor-pointer group flex items-center justify-between gap-3"
        @click="select(post)"
      >
        <div class="min-w-0 flex-1">
          <div class="flex items-center justify-between gap-2 mb-1">
            <span
              class="text-sm font-bold text-inkHeading group-hover:text-glacierPrimary transition-colors truncate"
              v-html="highlight(post.title)"
            ></span>
            <span class="font-mono text-[11px] text-inkMuted shrink-0">{{ formatDate(post.publishedAt) }}</span>
          </div>
          <p class="text-xs text-inkMuted line-clamp-1" v-html="highlight(post.excerpt)"></p>
        </div>
        <span
          class="text-base text-glacierPrimary opacity-0 -translate-x-1 group-hover:opacity-100 group-focus-visible:opacity-100 group-hover:translate-x-0 transition-all shrink-0"
          aria-hidden="true"
        >
          →
        </span>
      </button>
    </div>
  </el-dialog>
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Search } from '@element-plus/icons-vue'
import { getPosts, type PostSummary } from '../api/posts'
import { searchPosts } from '../api/search'
import { useSearchModal } from '../composables/useSearchModal'
import { formatDate } from '../utils/formatDate'
import { highlightMatches } from '../utils/searchHighlight'

/** 停止输入这么多时间之后再请求，连续输入时不逐个字符地请求。 */
const SEARCH_DELAY_MS = 250

const emit = defineEmits<{
  select: [post: PostSummary]
}>()

const { isOpen, close } = useSearchModal()

const inputElement = ref<{ focus: () => void } | null>(null)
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

function onInput() {
  window.clearTimeout(searchTimer)
  searchTimer = window.setTimeout(() => {
    void runSearch()
  }, SEARCH_DELAY_MS)
}

function highlight(text: string) {
  return highlightMatches(text, keyword.value.trim())
}

function select(post: PostSummary) {
  close()
  emit('select', post)
}

function onClosed() {
  keyword.value = ''
  results.value = []
  failed.value = false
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
  if (!open) return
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

<style scoped>
.search-dialog :deep(.el-dialog__header) {
  display: none;
}
.search-dialog :deep(.el-dialog__body) {
  padding: 1.25rem;
}
</style>
