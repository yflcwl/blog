<template>
  <div class="view-enter">
    <div class="flex flex-wrap items-center justify-between gap-2 mb-6">
      <h1 class="text-2xl sm:text-3xl font-bold text-inkHeading tracking-tight">文章</h1>
      <div class="flex items-center">
        <el-button @click="importOpen = true">
          <el-icon class="mr-1"><Upload /></el-icon>导入 Markdown
        </el-button>
        <el-button type="primary" @click="create">
          <el-icon class="mr-1"><Plus /></el-icon>新建文章
        </el-button>
      </div>
    </div>

    <el-radio-group v-model="filter" class="mb-6" size="default">
      <el-radio-button value="ALL">全部</el-radio-button>
      <el-radio-button value="UNPUBLISHED">未发布</el-radio-button>
      <el-radio-button value="PUBLISHED">已发布</el-radio-button>
      <el-radio-button value="PUBLISHED_WITH_CHANGES">有未发布的修改</el-radio-button>
    </el-radio-group>

    <el-result
      v-if="!posts.data.value && posts.error.value"
      icon="error"
      title="内容加载失败"
      sub-title="请稍后重试"
    >
      <template #extra>
        <el-button type="primary" @click="posts.reload()">重试</el-button>
      </template>
    </el-result>

    <el-empty
      v-else-if="posts.data.value && posts.data.value.list.length === 0"
      description="还没有文章"
    />

    <ul v-else-if="posts.data.value" class="space-y-3 p-0">
      <li
        v-for="item in posts.data.value.list"
        :key="item.id"
        class="glass-card rounded-2xl px-5 py-4 flex items-center justify-between gap-4"
      >
        <RouterLink :to="{ name: 'admin-post-edit', params: { id: item.id } }" class="min-w-0 flex-1 group">
          <div class="flex items-center gap-2.5 min-w-0">
            <el-tag v-if="item.featured" type="primary" effect="dark" size="small" round class="shrink-0">置顶</el-tag>
            <span class="text-base font-semibold text-inkHeading truncate group-hover:text-glacierPrimary transition-colors">
              {{ item.title || '未命名文章' }}
            </span>
          </div>
          <div class="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1.5 text-xs text-inkMuted">
            <span class="inline-flex items-center gap-1.5">
              <span class="w-1.5 h-1.5 rounded-full" :class="stateDotClass(item.state)"></span>
              <span>{{ stateLabel(item.state) }}</span>
            </span>
            <span v-if="item.updatedAt" class="font-mono">更新于 {{ formatDateTime(item.updatedAt) }}</span>
          </div>
        </RouterLink>
        <el-button type="danger" text @click="confirmDelete(item)">删除</el-button>
      </li>
    </ul>

    <div v-if="posts.data.value && posts.data.value.total > 0" class="mt-8 flex justify-center">
      <el-pagination
        :current-page="page"
        :page-size="size"
        :total="posts.data.value.total"
        layout="prev, pager, next"
        background
        @current-change="onPageChange"
      />
    </div>

    <MarkdownImportDialog v-model="importOpen" @imported="onImported" />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Upload } from '@element-plus/icons-vue'
import { deletePost, listPosts, type AdminPostItem, type PostState } from '../../api/admin'
import MarkdownImportDialog from '../../components/admin/MarkdownImportDialog.vue'
import { useFetch } from '../../composables/useFetch'
import { pageNumber, queryString } from '../../router/query'
import { formatDateTime } from '../../utils/formatDate'

type PostFilter = PostState | 'ALL'

const size = 10
const route = useRoute()
const router = useRouter()

const page = computed(() => pageNumber(route.query.page))

function stateFilter(value: unknown): PostFilter {
  const state = queryString(value)
  return state === 'UNPUBLISHED' || state === 'PUBLISHED' || state === 'PUBLISHED_WITH_CHANGES'
    ? state
    : 'ALL'
}

const filter = computed<PostFilter>({
  get: () => stateFilter(route.query.state),
  set: (next) => {
    void router.push({
      query: {
        ...route.query,
        state: next === 'ALL' ? undefined : next,
        page: undefined,
      },
    })
  },
})
const importOpen = ref(false)

const listTrigger = computed(() => `${page.value}:${filter.value}`)
const posts = useFetch(listTrigger, () => listPosts(page.value, size, filter.value))

function stateLabel(state: PostState): string {
  if (state === 'UNPUBLISHED') return '未发布'
  if (state === 'PUBLISHED') return '已发布'
  return '有未发布的修改'
}

function stateDotClass(state: PostState): string {
  if (state === 'UNPUBLISHED') return 'bg-slate-400'
  if (state === 'PUBLISHED') return 'bg-[#14B8A6]'
  return 'bg-glacierPrimary'
}

function onPageChange(next: number) {
  void router.push({ query: { ...route.query, page: next > 1 ? String(next) : undefined } })
}

async function create() {
  await router.push({ name: 'admin-post-new' })
}

function onImported(id: string) {
  void router.push({ name: 'admin-post-edit', params: { id } })
}

async function confirmDelete(item: AdminPostItem) {
  try {
    await ElMessageBox.confirm(
      `确定删除「${item.title || '未命名文章'}」吗？此操作不可恢复。`,
      '删除确认',
      { type: 'warning', confirmButtonText: '删除', confirmButtonType: 'danger', cancelButtonText: '取消' },
    )
  } catch {
    return
  }
  try {
    await deletePost(item.id)
    ElMessage.success('已删除')
    await posts.reload()
  } catch {
    ElMessage.error('删除失败')
  }
}
</script>
