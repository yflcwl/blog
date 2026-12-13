<template>
  <div class="view-enter">
    <div class="flex items-center justify-between mb-6">
      <h1 class="font-serif text-2xl font-semibold text-inkHeading">文章</h1>
      <button
        type="button"
        class="rounded-xl brand-gradient text-white text-sm font-medium px-5 py-2 shadow-sm transition hover:opacity-95 cursor-pointer"
        @click="create"
      >
        新建文章
      </button>
    </div>

    <div class="flex items-center gap-2 mb-6" aria-label="按状态筛选">
      <PillButton :active="filter === null" @click="filter = null">全部</PillButton>
      <PillButton :active="filter === 'UNPUBLISHED'" @click="filter = 'UNPUBLISHED'">未发布</PillButton>
      <PillButton :active="filter === 'PUBLISHED'" @click="filter = 'PUBLISHED'">已发布</PillButton>
      <PillButton :active="filter === 'PUBLISHED_WITH_CHANGES'" @click="filter = 'PUBLISHED_WITH_CHANGES'">
        有未发布的修改
      </PillButton>
    </div>

    <LoadState v-if="!posts.data.value && posts.error.value" state="failed" @retry="posts.reload()" />
    <LoadState v-else-if="posts.data.value && filtered.length === 0" state="empty" empty-text="还没有文章" />

    <ul v-else-if="posts.data.value" class="space-y-3">
      <li
        v-for="item in filtered"
        :key="item.id"
        class="glass-card rounded-2xl px-5 py-4 flex items-center justify-between gap-4"
      >
        <RouterLink :to="{ name: 'admin-post-edit', params: { id: item.id } }" class="min-w-0 flex-1 group">
          <div class="flex items-center gap-2.5 min-w-0">
            <span v-if="item.featured" class="shrink-0 text-xs px-2 py-0.5 rounded-full brand-gradient text-white">置顶</span>
            <span class="font-serif text-base font-medium text-inkHeading truncate group-hover:text-glacierPrimary transition">
              {{ item.title || '未命名文章' }}
            </span>
          </div>
          <div class="flex items-center gap-3 mt-1 text-xs text-inkMuted">
            <span>{{ stateLabel(item.state) }}</span>
            <span v-if="item.updatedAt">更新于 {{ formatDateTime(item.updatedAt) }}</span>
          </div>
        </RouterLink>
        <button
          type="button"
          class="shrink-0 text-sm text-inkMuted hover:text-red-500 transition cursor-pointer"
          @click="confirmDelete(item)"
        >
          删除
        </button>
      </li>
    </ul>

    <div v-if="posts.data.value && posts.data.value.total > 0" class="mt-8">
      <Pagination :page="page" :total="posts.data.value.total" :size="size" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { createPost, deletePost, listPosts, type AdminPostItem, type PostState } from '../../api/admin'
import PillButton from '../../components/PillButton.vue'
import LoadState from '../../components/LoadState.vue'
import Pagination from '../../components/Pagination.vue'
import { useFetch } from '../../composables/useFetch'
import { showToast } from '../../composables/useToast'

const size = 10
const route = useRoute()
const router = useRouter()

const page = computed(() => {
  const raw = Number(route.query.page)
  return Number.isInteger(raw) && raw >= 1 ? raw : 1
})

const filter = ref<PostState | null>(null)

const posts = useFetch(page, () => listPosts(page.value, size))

// 状态筛选在浏览器里做：个人博客文章量不大，无需再改后端接口
const filtered = computed(() => {
  const list = posts.data.value?.list ?? []
  if (filter.value === null) return list
  return list.filter((item) => item.state === filter.value)
})

function stateLabel(state: PostState): string {
  if (state === 'UNPUBLISHED') return '未发布'
  if (state === 'PUBLISHED') return '已发布'
  return '有未发布的修改'
}

async function create() {
  try {
    const { id } = await createPost('')
    await router.push({ name: 'admin-post-edit', params: { id } })
  } catch {
    showToast('新建失败')
  }
}

async function confirmDelete(item: AdminPostItem) {
  if (!window.confirm(`确定删除「${item.title || '未命名文章'}」吗？此操作不可恢复。`)) return
  try {
    await deletePost(item.id)
    showToast('已删除')
    await posts.reload()
  } catch {
    showToast('删除失败')
  }
}

function formatDateTime(value: string) {
  return value.replace('T', ' ').slice(0, 16)
}
</script>
