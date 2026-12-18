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

      <LoadState v-if="!list.data.value && list.error.value" state="failed" @retry="list.reload()" />
      <LoadState
        v-else-if="list.data.value && list.data.value.total === 0"
        state="empty"
        empty-text="这个标签下还没有文章"
      />
      <div v-else class="border-t border-slate-200">
        <PostCard v-for="post in list.data.value?.list" :key="post.id" :post="post" />
      </div>
      <Pagination
        v-if="list.data.value"
        :page="list.data.value.page"
        :total="list.data.value.total"
        :size="list.data.value.size"
      />
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getPosts } from '../api/posts'
import { getTags } from '../api/taxonomy'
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
const list = useFetch(
  () => [tag.value, page.value],
  () => getPosts({ page: page.value, tag: tag.value || undefined }),
)

function selectTag(name: string) {
  void router.push({ query: { tag: name === tag.value ? undefined : name } })
}
</script>
