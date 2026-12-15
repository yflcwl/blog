<template>
  <div class="view-enter space-y-9">
    <!-- 无白框编辑风页头 + 轻盈标签云 -->
    <section class="pt-2 sm:pt-4 space-y-6">
      <header class="space-y-2">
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
          class="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs sm:text-sm font-medium hover:-translate-y-0.5 active:scale-95 transition-all cursor-pointer"
          :class="
            tag === item.name
              ? 'bg-glacierPrimary text-white shadow-[0_6px_18px_-4px_rgba(5,165,250,0.5)]'
              : 'bg-white/65 hover:bg-white/95 backdrop-blur-md text-inkHeading border border-white/90 hover:border-glacierPrimary/35 shadow-[0_2px_10px_rgba(15,23,42,0.03)]'
          "
          @click="selectTag(item.name)"
        >
          <span># {{ item.name }}</span>
          <span
            class="font-mono text-[11px] px-1.5 py-0.5 rounded-full"
            :class="tag === item.name ? 'bg-white/20 text-white' : 'bg-glacierSecondary/18 text-[#0F766E]'"
          >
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
          class="text-xs text-inkMuted hover:text-glacierPrimary transition-colors cursor-pointer"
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
      <div v-else class="grid grid-cols-1 md:grid-cols-2 gap-7">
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
