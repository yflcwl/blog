<template>
  <div class="view-enter">
    <div class="flex flex-wrap items-center justify-between gap-2 mb-6">
      <h1 class="text-2xl sm:text-3xl font-bold text-inkHeading tracking-tight">专栏</h1>
      <el-button type="primary" data-series-create @click="openCreate">
        <el-icon class="mr-1"><Plus /></el-icon>新建专栏
      </el-button>
    </div>

    <LoadState v-if="!series.data.value && series.error.value" state="failed" @retry="series.reload()" />
    <LoadState
      v-else-if="series.data.value && series.data.value.list.length === 0"
      state="empty"
      empty-text="还没有专栏"
    />
    <ul v-else-if="series.data.value" data-series-list class="space-y-3 p-0">
      <li v-for="item in series.data.value.list" :key="item.id" data-series-item class="glass-card rounded-2xl px-5 py-4">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div class="min-w-0 flex-1 space-y-1.5">
            <div class="flex flex-wrap items-center gap-2">
              <span data-series-name class="text-base font-semibold text-inkHeading truncate">{{ item.name }}</span>
              <el-tag
                :type="item.visible ? 'success' : 'info'"
                size="small"
                effect="plain"
                round
                data-series-visibility
              >
                {{ item.visible ? '公开' : '隐藏' }}
              </el-tag>
            </div>
            <p data-series-slug class="font-mono text-xs text-inkMuted">/{{ item.slug }}</p>
            <p v-if="item.intro" data-series-intro class="text-sm text-inkBody truncate" :title="item.intro">
              {{ item.intro }}
            </p>
            <div class="flex flex-wrap items-center gap-2 pt-0.5 text-xs">
              <span
                data-series-count
                :class="hasChapterWarning(item) ? 'text-red-500 font-medium' : 'text-inkMuted'"
              >
                可读 <span data-series-readable>{{ item.readableCount }}</span> / 共
                <span data-series-total>{{ item.chapterCount }}</span> 章
              </span>
              <span
                v-if="hasChapterWarning(item)"
                data-series-warning
                class="px-1.5 py-0.5 rounded bg-red-50 text-red-500"
              >
                {{ chapterWarningText(item) }}
              </span>
            </div>
          </div>
          <div class="flex items-center gap-1 shrink-0">
            <el-button size="small" text data-series-edit @click="openEdit(item)">编辑</el-button>
            <el-button
              size="small"
              text
              :disabled="togglingId !== null"
              :loading="togglingId === item.id"
              data-series-toggle
              @click="toggleVisible(item)"
            >
              {{ item.visible ? '隐藏' : '公开' }}
            </el-button>
          </div>
        </div>
      </li>
    </ul>

    <div v-if="series.data.value" class="mt-8 flex flex-col items-center gap-3">
      <p data-series-total-count class="text-xs text-inkMuted">共 {{ series.data.value.total }} 个专栏</p>
      <el-pagination
        v-if="series.data.value.total > 0"
        :current-page="page"
        :page-size="size"
        :total="series.data.value.total"
        layout="prev, pager, next"
        background
        @current-change="onPageChange"
      />
    </div>
  </div>

  <el-dialog
    v-model="dialogOpen"
    :title="dialogTitle"
    width="min(780px, 95vw)"
    top="4vh"
    :append-to-body="false"
    :close-on-click-modal="!submitting"
    :close-on-press-escape="!submitting"
    :show-close="!submitting"
  >
    <div class="space-y-4">
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div class="space-y-1">
          <p class="text-xs font-medium text-inkMuted">名称</p>
          <el-input
            v-model="nameInput"
            data-series-name-input
            placeholder="请输入专栏名称"
            :disabled="submitting"
          />
        </div>
        <div class="space-y-1">
          <p class="text-xs font-medium text-inkMuted">slug</p>
          <el-input
            v-model="slugInput"
            data-series-slug-input
            placeholder="例如 java-concurrency"
            :disabled="submitting || isEditing"
          />
        </div>
      </div>

      <div class="space-y-1">
        <p class="text-xs font-medium text-inkMuted">简介</p>
        <el-input
          v-model="introInput"
          data-series-intro-input
          type="textarea"
          :rows="2"
          placeholder="可选，简单介绍这个专栏"
          :disabled="submitting"
        />
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
        <div class="space-y-1">
          <p class="text-xs font-medium text-inkMuted">排序值</p>
          <el-input-number
            v-model="sortOrderInput"
            data-series-sort-input
            :step="1"
            :disabled="submitting"
            controls-position="right"
            style="width: 100%"
          />
        </div>
        <div class="flex items-center gap-2 sm:pt-5">
          <span class="text-xs font-medium text-inkMuted">是否公开</span>
          <el-switch v-model="visibleInput" data-series-visible-input :disabled="submitting" />
          <span class="text-xs text-inkMuted">{{ visibleInput ? '读者可见' : '保持隐藏' }}</span>
        </div>
      </div>

      <div
        v-if="isEditing && detailLoading"
        data-series-detail-loading
        class="rounded-xl border border-slate-200/80 bg-slate-50/60 px-4 py-3 text-sm text-inkMuted"
      >
        正在加载专栏详情...
      </div>
      <div
        v-else-if="isEditing && detailError"
        class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50/60 px-4 py-3"
      >
        <p class="text-sm text-red-500" data-series-detail-error>{{ detailError }}</p>
        <el-button size="small" data-series-detail-retry @click="retryDetail">重试</el-button>
      </div>

      <template v-if="!isEditing || detailLoaded">
        <section class="space-y-2">
          <div class="flex items-center justify-between gap-2">
            <h3 class="text-sm font-semibold text-inkHeading">章节顺序</h3>
            <span class="text-xs text-inkMuted">共 {{ chapters.length }} 章，按顺序阅读</span>
          </div>
          <p
            v-if="chapters.length === 0"
            data-series-chapter-empty
            class="rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-sm text-inkMuted"
          >
            还没有选择章节，从下方文章列表添加
          </p>
          <ol v-else data-series-chapter-list class="space-y-2 p-0 list-none">
            <li
              v-for="(chapter, index) in chapters"
              :key="chapter.id"
              data-series-chapter
              class="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200/80 bg-white/70 px-3 py-2"
            >
              <span class="w-5 shrink-0 font-mono text-xs text-inkMuted">{{ index + 1 }}.</span>
              <span data-chapter-title class="min-w-0 flex-1 truncate text-sm font-medium text-inkHeading">
                {{ chapter.title || '未命名文章' }}
              </span>
              <div class="flex shrink-0 flex-wrap items-center gap-1">
                <el-tag size="small" :type="chapterStateTagType(chapter.state)" effect="plain">
                  {{ chapterStateLabel(chapter.state) }}
                </el-tag>
                <el-tag v-if="!chapter.readable" size="small" type="danger" effect="plain">
                  不可读
                </el-tag>
              </div>
              <div class="flex shrink-0 items-center gap-1">
                <el-button
                  size="small"
                  text
                  :disabled="submitting || index === 0"
                  data-chapter-up
                  @click="moveChapter(index, -1)"
                >
                  上移
                </el-button>
                <el-button
                  size="small"
                  text
                  :disabled="submitting || index === chapters.length - 1"
                  data-chapter-down
                  @click="moveChapter(index, 1)"
                >
                  下移
                </el-button>
                <el-button
                  size="small"
                  text
                  type="danger"
                  :disabled="submitting"
                  data-chapter-remove
                  @click="removeChapter(index)"
                >
                  移出
                </el-button>
              </div>
            </li>
          </ol>
        </section>

        <section data-post-picker class="space-y-2 rounded-2xl border border-slate-200/80 bg-slate-50/40 p-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h3 class="text-sm font-semibold text-inkHeading">选择文章</h3>
            <el-radio-group
              v-model="postFilter"
              size="small"
              :disabled="submitting"
              @change="onPostFilterChange"
            >
              <el-radio-button v-for="option in postFilters" :key="option.value" :value="option.value">
                {{ option.label }}
              </el-radio-button>
            </el-radio-group>
          </div>

          <p v-if="postLoading" data-post-loading class="py-3 text-center text-sm text-inkMuted">
            正在加载文章...
          </p>
          <div v-else-if="postError" class="flex flex-wrap items-center justify-center gap-3 py-3">
            <p class="text-sm text-red-500" data-post-error>{{ postError }}</p>
            <el-button size="small" data-post-retry @click="retryPosts">重试</el-button>
          </div>
          <p
            v-else-if="postList && postList.list.length === 0"
            data-post-empty
            class="py-3 text-center text-sm text-inkMuted"
          >
            没有符合条件的文章
          </p>
          <ul v-else-if="postList" data-post-list class="max-h-56 space-y-1.5 overflow-y-auto p-0">
            <li
              v-for="post in postList.list"
              :key="post.id"
              data-post-item
              class="flex items-center justify-between gap-3 rounded-lg border border-slate-200/60 bg-white px-3 py-2"
            >
              <div class="min-w-0 flex-1">
                <p data-post-title class="truncate text-sm text-inkHeading">{{ post.title || '未命名文章' }}</p>
                <p class="mt-0.5 flex items-center gap-1.5 text-xs text-inkMuted">
                  <span class="h-1.5 w-1.5 rounded-full" :class="postStateDotClass(post.state)"></span>
                  <span data-post-state>{{ chapterStateLabel(post.state) }}</span>
                </p>
              </div>
              <el-button
                size="small"
                :type="isSelected(post.id) ? 'info' : 'primary'"
                :disabled="isSelected(post.id) || submitting"
                data-post-add
                @click="addChapter(post)"
              >
                {{ isSelected(post.id) ? '已添加' : '添加' }}
              </el-button>
            </li>
          </ul>

          <div v-if="postList && postList.total > 0" class="flex justify-center pt-1">
            <el-pagination
              size="small"
              :current-page="postPage"
              :page-size="postSize"
              :total="postList.total"
              layout="prev, pager, next"
              background
              @current-change="onPostPageChange"
            />
          </div>
        </section>
      </template>

      <p v-if="formError" class="text-sm text-red-500" data-series-error>{{ formError }}</p>
    </div>
    <template #footer>
      <div class="flex justify-end gap-2">
        <el-button :disabled="submitting" data-series-cancel @click="closeDialog">取消</el-button>
        <el-button
          type="primary"
          data-series-submit
          :loading="submitting"
          :disabled="submitting || (isEditing && (!detailLoaded || detailLoading))"
          @click="submit"
        >
          {{ isEditing ? '保存' : '创建' }}
        </el-button>
      </div>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import { listPosts, type AdminPostItem, type PostState } from '../../api/admin'
import {
  createAdminSeries,
  getAdminSeries,
  listAdminSeries,
  updateAdminSeries,
  type AdminSeriesChapter,
  type AdminSeriesChapterState,
  type AdminSeriesInput,
  type AdminSeriesItem,
} from '../../api/adminSeries'
import type { PageResult } from '../../api/types'
import LoadState from '../../components/LoadState.vue'
import { useFetch } from '../../composables/useFetch'
import { pageNumber } from '../../router/query'

type PostFilter = PostState | 'ALL'

interface PostFilterOption {
  value: PostFilter
  label: string
}

const size = 10
const postSize = 5

const postFilters: PostFilterOption[] = [
  { value: 'ALL', label: '全部' },
  { value: 'UNPUBLISHED', label: '未发布' },
  { value: 'PUBLISHED', label: '已发布' },
  { value: 'PUBLISHED_WITH_CHANGES', label: '有未发布的修改' },
]

const route = useRoute()
const router = useRouter()

const page = computed(() => pageNumber(route.query.page))
const series = useFetch(page, () => listAdminSeries(page.value, size))

function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback
}

function hasChapterWarning(item: AdminSeriesItem) {
  return item.readableCount === 0 || item.readableCount < item.chapterCount
}

function chapterWarningText(item: AdminSeriesItem) {
  if (item.readableCount === 0) return '无可读章节'
  return '含失效或不可读章节'
}

function chapterStateLabel(state: AdminSeriesChapterState | PostState) {
  if (state === 'UNPUBLISHED') return '未发布'
  if (state === 'PUBLISHED') return '已发布'
  if (state === 'PUBLISHED_WITH_CHANGES') return '有未发布的修改'
  if (state === 'MISSING' || state === 'DELETED') return '已失效'
  return '未知状态'
}

function chapterStateTagType(state: AdminSeriesChapterState) {
  if (state === 'PUBLISHED') return 'success'
  if (state === 'PUBLISHED_WITH_CHANGES') return 'warning'
  if (state === 'MISSING' || state === 'DELETED') return 'danger'
  return 'info'
}

function postStateDotClass(state: PostState) {
  if (state === 'UNPUBLISHED') return 'bg-slate-400'
  if (state === 'PUBLISHED') return 'bg-[#14B8A6]'
  return 'bg-glacierPrimary'
}

function isReadableState(state: PostState) {
  return state === 'PUBLISHED' || state === 'PUBLISHED_WITH_CHANGES'
}

function onPageChange(next: number) {
  void router.push({ query: { ...route.query, page: next > 1 ? String(next) : undefined } })
}

const togglingId = ref<string | null>(null)

async function toggleVisible(item: AdminSeriesItem) {
  if (togglingId.value) return
  togglingId.value = item.id
  try {
    await updateAdminSeries(item.id, {
      name: item.name,
      slug: item.slug,
      intro: item.intro,
      visible: !item.visible,
      sortOrder: item.sortOrder,
      postIds: null,
    })
    ElMessage.success(item.visible ? '已隐藏' : '已公开')
    await series.reload()
  } catch (error) {
    ElMessage.error(errorMessage(error, '操作失败'))
  } finally {
    togglingId.value = null
  }
}

const dialogOpen = ref(false)
const editingId = ref<string | null>(null)
const nameInput = ref('')
const slugInput = ref('')
const introInput = ref('')
const sortOrderInput = ref(0)
const visibleInput = ref(false)
const chapters = ref<AdminSeriesChapter[]>([])
const formError = ref('')
const submitting = ref(false)
const detailLoading = ref(false)
const detailError = ref('')
const detailLoaded = ref(false)
let detailRequest = 0

const isEditing = computed(() => editingId.value !== null)
const dialogTitle = computed(() => (isEditing.value ? '编辑专栏' : '新建专栏'))

const postFilter = ref<PostFilter>('ALL')
const postPage = ref(1)
const postList = ref<PageResult<AdminPostItem> | null>(null)
const postLoading = ref(false)
const postError = ref('')
let postRequest = 0

function resetPostPicker() {
  postFilter.value = 'ALL'
  postPage.value = 1
  postList.value = null
  postError.value = ''
}

async function loadPosts() {
  const current = ++postRequest
  postLoading.value = true
  postError.value = ''
  try {
    const result = await listPosts(postPage.value, postSize, postFilter.value)
    if (current === postRequest) {
      postList.value = result
    }
  } catch (error) {
    if (current === postRequest) {
      postError.value = errorMessage(error, '文章加载失败')
    }
  } finally {
    if (current === postRequest) {
      postLoading.value = false
    }
  }
}

function retryPosts() {
  void loadPosts()
}

function onPostFilterChange() {
  postPage.value = 1
  void loadPosts()
}

function onPostPageChange(next: number) {
  if (postPage.value === next) return
  postPage.value = next
  void loadPosts()
}

function isSelected(postId: string) {
  return chapters.value.some((chapter) => chapter.id === postId)
}

function addChapter(post: AdminPostItem) {
  if (submitting.value || isSelected(post.id)) return
  chapters.value.push({
    id: post.id,
    title: post.title || '未命名文章',
    slug: post.slug,
    state: post.state,
    readable: isReadableState(post.state),
  })
}

function removeChapter(index: number) {
  if (submitting.value) return
  chapters.value.splice(index, 1)
}

function moveChapter(index: number, offset: -1 | 1) {
  if (submitting.value) return
  const target = index + offset
  if (target < 0 || target >= chapters.value.length) return
  const next = chapters.value.slice()
  const [moved] = next.splice(index, 1)
  next.splice(target, 0, moved)
  chapters.value = next
}

async function loadDetail(id: string) {
  const current = ++detailRequest
  detailLoading.value = true
  detailError.value = ''
  try {
    const detail = await getAdminSeries(id)
    if (current !== detailRequest || editingId.value !== id) return
    nameInput.value = detail.name
    slugInput.value = detail.slug
    introInput.value = detail.intro
    sortOrderInput.value = detail.sortOrder
    visibleInput.value = detail.visible
    chapters.value = detail.chapters.map((chapter) => ({ ...chapter }))
    detailLoaded.value = true
  } catch (error) {
    if (current !== detailRequest) return
    detailLoaded.value = false
    detailError.value = errorMessage(error, '专栏详情加载失败')
  } finally {
    if (current === detailRequest) {
      detailLoading.value = false
    }
  }
}

function retryDetail() {
  if (!editingId.value || detailLoading.value) return
  void loadDetail(editingId.value)
}

function openCreate() {
  editingId.value = null
  nameInput.value = ''
  slugInput.value = ''
  introInput.value = ''
  sortOrderInput.value = 0
  visibleInput.value = false
  chapters.value = []
  formError.value = ''
  detailLoading.value = false
  detailError.value = ''
  detailLoaded.value = true
  dialogOpen.value = true
  resetPostPicker()
  void loadPosts()
}

function openEdit(item: AdminSeriesItem) {
  editingId.value = item.id
  nameInput.value = item.name
  slugInput.value = item.slug
  introInput.value = item.intro
  sortOrderInput.value = item.sortOrder
  visibleInput.value = item.visible
  chapters.value = []
  formError.value = ''
  detailLoading.value = false
  detailError.value = ''
  detailLoaded.value = false
  dialogOpen.value = true
  resetPostPicker()
  void loadPosts()
  void loadDetail(item.id)
}

function closeDialog() {
  if (submitting.value) return
  dialogOpen.value = false
}

async function submit() {
  if (submitting.value) return
  if (isEditing.value && (!detailLoaded.value || detailLoading.value)) return
  const name = nameInput.value.trim()
  if (!name) {
    formError.value = '请输入专栏名称'
    return
  }
  const slug = slugInput.value.trim()
  if (!slug) {
    formError.value = '请输入 slug'
    return
  }
  const sortOrder = Number.isFinite(sortOrderInput.value) ? Math.trunc(sortOrderInput.value) : 0
  const input: AdminSeriesInput = {
    name,
    slug,
    intro: introInput.value,
    visible: visibleInput.value,
    sortOrder,
    postIds: chapters.value.map((chapter) => chapter.id),
  }
  submitting.value = true
  formError.value = ''
  try {
    if (editingId.value) {
      await updateAdminSeries(editingId.value, input)
      ElMessage.success('已保存')
    } else {
      await createAdminSeries(input)
      ElMessage.success('已创建')
    }
    dialogOpen.value = false
    await series.reload()
  } catch (error) {
    formError.value = errorMessage(error, editingId.value ? '保存失败' : '创建失败')
  } finally {
    submitting.value = false
  }
}
</script>
