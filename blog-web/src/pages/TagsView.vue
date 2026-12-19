<template>
  <div class="view-enter space-y-9">
    <section class="space-y-6">
      <header class="page-heading space-y-2">
        <OrbitArt />
        <h1 class="text-3xl sm:text-4xl font-bold text-inkHeading tracking-tight">标签</h1>
        <p class="text-sm text-inkMuted">按主题浏览全部文章</p>
      </header>

      <LoadState v-if="!tags.data.value && tags.error.value" state="failed" @retry="tags.reload()" />
      <LoadState
        v-else-if="tags.data.value && tags.data.value.length === 0"
        state="empty"
        empty-text="还没有标签"
      />
      <div v-else class="flex flex-wrap items-center gap-2.5">
        <button
          v-for="item in tags.data.value"
          :key="item.id"
          type="button"
          class="action"
          :class="{ 'action-primary': tag === item.name }"
          :aria-pressed="tag === item.name"
          @click="selectTag(item.name)"
        >
          <span class="break-all">{{ item.name }}</span>
          <span class="text-xs opacity-70">
            {{ item.count }}
          </span>
        </button>
      </div>
    </section>

    <!-- 选中的标签下的文章；没有选中标签时列出全部文章 -->
    <section class="space-y-5">
      <div v-if="tag" class="flex items-center justify-between gap-3 px-1">
        <div class="flex items-center gap-2 text-xs text-inkMuted">
          <span>当前筛选</span>
          <span class="px-2.5 py-0.5 rounded-full bg-glacierPrimary/10 text-glacierPrimary font-medium">
            # {{ tag }}
          </span>
        </div>
        <button
          type="button"
          class="action action-sm action-quiet"
          @click="selectTag('')"
        >
          清除筛选
        </button>
      </div>

      <LoadState v-if="listError" state="failed" @retry="loadList()" />
      <div v-else-if="listLoading" class="space-y-8 py-8" role="status" aria-label="正在加载文章">
        <el-skeleton v-for="n in 2" :key="n" :rows="3" animated />
      </div>
      <LoadState
        v-else-if="listData && listData.total === 0"
        state="empty"
        empty-text="这个标签下还没有文章"
      />
      <div v-else class="border-t border-slate-200">
        <PostCard v-for="post in listData?.list ?? []" :key="post.id" :post="post" />
      </div>
      <Pagination
        v-if="listData"
        :page="listData.page"
        :total="listData.total"
        :size="listData.size"
      />
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, shallowRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getPosts, type PostSummary } from '../api/posts'
import { ApiError } from '../api/http'
import { getTags } from '../api/taxonomy'
import type { PageResult } from '../api/types'
import OrbitArt from '../components/hero/OrbitArt.vue'
import LoadState from '../components/LoadState.vue'
import Pagination from '../components/Pagination.vue'
import PostCard from '../components/PostCard.vue'
import { useFetch } from '../composables/useFetch'
import { pageNumber, queryString } from '../router/query'

const route = useRoute()
const router = useRouter()

/** 选中的标签名称，空字符串表示没有筛选。 */
const tag = computed(() => queryString(route.query.tag))
const page = computed(() => pageNumber(route.query.page))

const tags = useFetch(() => 0, getTags)

/** 标签和页码组成列表请求条件；状态按条件隔离，避免旧条件的响应覆盖或残留。 */
const listKey = computed(() => `${tag.value}\u0000${page.value}`)
const listResult = shallowRef<{ key: string; data: PageResult<PostSummary> } | null>(null)
const listFailure = shallowRef<{ key: string; error: ApiError } | null>(null)
let listRequest = 0
let disposed = false

const listData = computed(() => {
  const result = listResult.value
  return result?.key === listKey.value ? result.data : null
})
const listError = computed(() => {
  const failure = listFailure.value
  return failure?.key === listKey.value ? failure.error : null
})
const listLoading = computed(() => !listData.value && !listError.value)

async function loadList() {
  const current = ++listRequest
  const key = listKey.value
  const requestTag = tag.value
  const requestPage = page.value
  listResult.value = null
  listFailure.value = null
  try {
    const data = await getPosts({ page: requestPage, tag: requestTag || undefined })
    if (!disposed && current === listRequest) {
      listResult.value = { key, data }
    }
  } catch (cause) {
    if (!disposed && current === listRequest) {
      listFailure.value = {
        key,
        error: cause instanceof ApiError
          ? cause
          : new ApiError(-1, cause instanceof Error ? cause.message : '请求失败', 0),
      }
    }
  }
}

watch([tag, page], () => {
  void loadList()
}, { immediate: true })

onBeforeUnmount(() => {
  disposed = true
  listRequest++
})

function selectTag(name: string) {
  void router.push({ query: { tag: name === tag.value ? undefined : name } })
}
</script>
