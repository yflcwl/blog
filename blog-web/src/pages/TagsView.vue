<template>
  <div class="view-enter space-y-8">
    <!-- 标签云 -->
    <section class="glass-panel rounded-3xl p-7 sm:p-10 text-center space-y-6">
      <h1 class="text-2xl sm:text-3xl font-bold text-inkHeading tracking-tight">标签</h1>
      <LoadState v-if="!tags.data.value && tags.error.value" state="failed" @retry="tags.reload()" />
      <LoadState
        v-else-if="tags.data.value && tags.data.value.length === 0"
        state="empty"
        empty-text="还没有标签"
      />
      <div v-else class="flex flex-wrap items-center justify-center gap-2.5 max-w-2xl mx-auto">
        <button
          v-for="item in tags.data.value"
          :key="item.id"
          type="button"
          class="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs sm:text-sm font-medium transition-all cursor-pointer"
          :class="
            tag === item.name
              ? 'bg-glacierPrimary text-white shadow-md'
              : 'bg-white/75 hover:bg-white text-inkHeading border border-white/95 hover:border-glacierSecondary'
          "
          @click="selectTag(item.name)"
        >
          <span># {{ item.name }}</span>
          <span
            class="font-mono text-[11px] px-1.5 py-0.5 rounded-full"
            :class="tag === item.name ? 'bg-white/20' : 'bg-glacierSecondary/20 text-[#0F5257]'"
          >
            {{ item.count }}
          </span>
        </button>
      </div>
    </section>

    <!-- 选中的标签下的文章；没有选中标签时列出全部文章 -->
    <section class="space-y-4">
      <div v-if="tag" class="flex items-center justify-end px-1">
        <button type="button" class="text-xs text-glacierPrimary hover:underline cursor-pointer" @click="selectTag('')">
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
