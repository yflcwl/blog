<template>
  <el-dialog
    v-model="isOpen"
    :transition="transition"
    :show-close="false"
    width="min(600px, 94vw)"
    class="search-dialog"
    :lock-scroll="true"
    :append-to-body="false"
    align-center
    @closed="onClosed"
  >
    <div class="flex items-center gap-3 px-1 pb-3 border-b border-slate-200/65">
      <el-input
        ref="inputElement"
        :prefix-icon="Search"
        size="large"
        v-model="keyword"
        type="text"
        placeholder="搜索文章标题、摘要或标签..."
        class="flex-1"
        @input="onInput"
      />
      <button type="button" class="action action-sm" aria-label="关闭搜索" @click="isOpen = false">ESC</button>
    </div>

    <div class="max-h-[56vh] overflow-y-auto mt-3 space-y-1">
      <div v-if="loading" class="py-10 text-center text-sm text-inkMuted">搜索中…</div>
      <div v-else-if="failed" class="py-10 text-center text-sm text-inkMuted">
        搜索失败，请稍后再试
        <button type="button" class="ml-2 text-glacierPrimary underline underline-offset-2" @click="retry">重试</button>
      </div>
      <div v-else-if="status === 'success' && results.length === 0" class="py-10 text-center text-sm text-inkMuted">没有找到相关文章</div>
      <template v-if="status === 'success'">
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
      </template>
    </div>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { dialogTransition, reveal } from '../utils/motion'
import { Search } from '@element-plus/icons-vue'
import { getPosts, type PostSummary } from '../api/posts'
import { searchPosts } from '../api/search'
import { useSearchModal } from '../composables/useSearchModal'
import { formatDate } from '../utils/formatDate'
import { highlightMatches } from '../utils/searchHighlight'

/** 停止输入这么多时间之后再请求，连续输入时不逐个字符地请求。 */
const transition = dialogTransition('[data-search-trigger]')
const SEARCH_DELAY_MS = 250

const emit = defineEmits<{
  select: [post: PostSummary]
}>()

const { isOpen, close } = useSearchModal()

type SearchStatus = 'idle' | 'loading' | 'success' | 'error'

const inputElement = ref<{ focus: () => void } | null>(null)
const keyword = ref('')
const results = ref<PostSummary[]>([])
const status = ref<SearchStatus>('idle')
const loading = computed(() => status.value === 'loading')
const failed = computed(() => status.value === 'error')
let searchTimer: number | undefined
// 请求序号：输入变化、关闭弹窗或卸载时递增，旧响应返回时直接丢弃
let request = 0

function cancelPendingSearch() {
  if (searchTimer !== undefined) {
    window.clearTimeout(searchTimer)
    searchTimer = undefined
  }
}

/** 使在途请求和待执行的防抖搜索全部失效。 */
function invalidateSearch() {
  request += 1
  cancelPendingSearch()
}

/** 按当前的关键词请求。没有关键词时列出最新的文章，和原型打开弹窗时的显示一致。 */
async function runSearch() {
  cancelPendingSearch()
  const current = ++request
  const text = keyword.value.trim()
  results.value = []
  status.value = 'loading'
  try {
    const found = text ? await searchPosts(text) : (await getPosts({ page: 1 })).list
    if (current === request) {
      results.value = found
      status.value = 'success'
    }
  } catch {
    if (current === request) {
      results.value = []
      status.value = 'error'
    }
  }
}

watch(results, (_, __, cleanup) => {
  const stop = reveal(Array.from(document.querySelectorAll<HTMLElement>('.search-dialog [data-search-result]')).slice(0, 6), 100)
  if (stop) cleanup(stop)
}, { flush: 'post' })

function onInput() {
  invalidateSearch()
  results.value = []
  if (!keyword.value.trim()) {
    status.value = 'idle'
    return
  }
  status.value = 'loading'
  searchTimer = window.setTimeout(() => {
    searchTimer = undefined
    void runSearch()
  }, SEARCH_DELAY_MS)
}

function retry() {
  void runSearch()
}

function highlight(text: string) {
  return highlightMatches(text, keyword.value.trim())
}

function select(post: PostSummary) {
  close()
  emit('select', post)
}

function onClosed() {
  invalidateSearch()
  keyword.value = ''
  results.value = []
  status.value = 'idle'
}

function onKeydown(event: KeyboardEvent) {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault()
    isOpen.value = true
  } else if (event.key === 'Escape') {
    close()
  }
}

// 打开时清空上次的输入，把光标放进输入框，并列出最新的文章；关闭时立即让旧请求失效
watch(isOpen, async (open) => {
  if (!open) {
    invalidateSearch()
    return
  }
  invalidateSearch()
  keyword.value = ''
  results.value = []
  status.value = 'loading'
  await nextTick()
  if (!isOpen.value) return
  inputElement.value?.focus()
  await runSearch()
}, { flush: 'sync' })

onMounted(() => {
  document.addEventListener('keydown', onKeydown)
})
onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKeydown)
  invalidateSearch()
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
