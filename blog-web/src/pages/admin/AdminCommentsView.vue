<template>
  <div class="view-enter">
    <div class="flex flex-wrap items-center justify-between gap-2 mb-6">
      <h1 class="text-2xl sm:text-3xl font-bold text-inkHeading tracking-tight">评论</h1>
    </div>

    <div class="mb-6 flex flex-wrap items-center gap-3">
      <el-radio-group v-model="visibilityFilter" size="default" data-comment-filter>
        <el-radio-button value="ALL">全部</el-radio-button>
        <el-radio-button value="VISIBLE">可见</el-radio-button>
        <el-radio-button value="HIDDEN">已隐藏</el-radio-button>
      </el-radio-group>
      <span v-if="postIdFilter" data-comment-post-filter class="text-xs text-inkMuted">
        仅显示文章 #{{ postIdFilter }} 的评论
        <button type="button" class="ml-1 text-glacierPrimary hover:underline" data-comment-clear-post @click="clearPostFilter">
          清除
        </button>
      </span>
    </div>

    <div
      v-if="comments.loading.value && !comments.data.value"
      data-comments-loading
      class="flex items-center justify-center gap-3 py-16 text-sm text-inkMuted"
      role="status"
    >
      评论加载中…
    </div>
    <LoadState v-else-if="comments.error.value" state="failed" @retry="comments.reload()" />
    <LoadState
      v-else-if="comments.data.value && comments.data.value.list.length === 0"
      state="empty"
      empty-text="没有符合条件的评论"
    />
    <ul v-else-if="comments.data.value" data-comment-list class="space-y-3 p-0">
      <li
        v-for="item in comments.data.value.list"
        :key="item.id"
        data-comment-item
        class="glass-card rounded-2xl px-5 py-4"
      >
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div class="min-w-0 flex-1 space-y-1.5">
            <div class="flex flex-wrap items-center gap-2">
              <span data-comment-post-title class="truncate text-base font-semibold text-inkHeading">
                {{ item.postTitle || '未命名文章' }}
              </span>
              <el-tag
                size="small"
                :type="item.postReadable ? 'success' : 'info'"
                effect="plain"
                round
                data-comment-readability
              >
                {{ item.postReadable ? '可公开' : '不可公开' }}
              </el-tag>
              <el-tag
                size="small"
                :type="item.visible ? 'success' : 'info'"
                effect="plain"
                round
                data-comment-visibility
              >
                {{ item.visible ? '可见' : '已隐藏' }}
              </el-tag>
            </div>
            <p
              v-if="item.postReadable && item.postSlug"
              data-comment-post-slug
              class="font-mono text-xs text-inkMuted"
            >
              /{{ item.postSlug }}
            </p>
            <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-inkMuted">
              <span data-comment-nickname class="font-medium text-inkBody">{{ item.nickname }}</span>
              <span data-comment-time class="font-mono">{{ formatDateTime(item.createdAt) }}</span>
            </div>
            <p data-comment-content class="whitespace-pre-wrap break-words text-sm text-inkBody">{{ item.content }}</p>
          </div>
          <div class="flex shrink-0 items-center">
            <el-button
              size="small"
              :type="item.visible ? 'danger' : 'primary'"
              text
              :disabled="isSubmitting(item.id)"
              :loading="isSubmitting(item.id)"
              data-comment-toggle
              @click="toggleVisibility(item)"
            >
              {{ item.visible ? '隐藏' : '恢复' }}
            </el-button>
          </div>
        </div>
      </li>
    </ul>

    <div v-if="comments.data.value" class="mt-8 flex flex-col items-center gap-3">
      <p data-comment-total class="text-xs text-inkMuted">共 {{ comments.data.value.total }} 条评论</p>
      <el-pagination
        v-if="comments.data.value.total > 0"
        :current-page="page"
        :page-size="size"
        :total="comments.data.value.total"
        layout="prev, pager, next"
        background
        @current-change="onPageChange"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  listAdminComments,
  updateCommentVisibility,
  type AdminCommentFilter,
  type AdminCommentItem,
} from '../../api/adminComments'
import LoadState from '../../components/LoadState.vue'
import { useFetch } from '../../composables/useFetch'
import { pageNumber, queryString } from '../../router/query'
import { formatDateTime } from '../../utils/formatDate'

type VisibilityFilter = 'ALL' | 'VISIBLE' | 'HIDDEN'

const size = 10
const route = useRoute()
const router = useRouter()

const page = computed(() => pageNumber(route.query.page))
const postIdFilter = computed(() => queryString(route.query.postId).trim())

function parseVisibility(value: unknown): VisibilityFilter {
  const raw = queryString(value)
  if (raw === 'true') return 'VISIBLE'
  if (raw === 'false') return 'HIDDEN'
  return 'ALL'
}

const visibilityFilter = computed<VisibilityFilter>({
  get: () => parseVisibility(route.query.visible),
  set: (next) => {
    void router.push({
      query: {
        ...route.query,
        visible: next === 'ALL' ? undefined : next === 'VISIBLE' ? 'true' : 'false',
        page: undefined,
      },
    })
  },
})

function filterParams(): AdminCommentFilter {
  const params: AdminCommentFilter = {}
  if (postIdFilter.value) {
    params.postId = postIdFilter.value
  }
  if (visibilityFilter.value !== 'ALL') {
    params.visible = visibilityFilter.value === 'VISIBLE'
  }
  return params
}

const listTrigger = computed(() => `${page.value}:${visibilityFilter.value}:${postIdFilter.value}`)
const comments = useFetch(listTrigger, () => listAdminComments(page.value, size, filterParams()))

const submittingIds = ref<Record<string, boolean>>({})

function isSubmitting(id: string) {
  return Boolean(submittingIds.value[id])
}

function setSubmitting(id: string, value: boolean) {
  if (value) {
    submittingIds.value = { ...submittingIds.value, [id]: true }
    return
  }
  const next = { ...submittingIds.value }
  delete next[id]
  submittingIds.value = next
}

function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback
}

async function refreshAfterChange() {
  await comments.reload()
  if (comments.data.value && comments.data.value.list.length === 0 && page.value > 1) {
    const previous = page.value - 1
    await router.push({
      query: {
        ...route.query,
        page: previous > 1 ? String(previous) : undefined,
      },
    })
  }
}

async function toggleVisibility(item: AdminCommentItem) {
  if (isSubmitting(item.id)) return
  const hide = item.visible
  try {
    await ElMessageBox.confirm(
      hide
        ? `隐藏后读者将看不到这条评论，确定隐藏「${item.nickname}」的评论吗？`
        : `恢复后这条评论会重新显示在公开页面（文章不可公开时仍不会展示），确定恢复「${item.nickname}」的评论吗？`,
      hide ? '隐藏确认' : '恢复确认',
      {
        type: 'warning',
        confirmButtonText: hide ? '隐藏' : '恢复',
        confirmButtonType: hide ? 'danger' : 'primary',
        cancelButtonText: '取消',
      },
    )
  } catch {
    return
  }
  setSubmitting(item.id, true)
  try {
    await updateCommentVisibility(item.id, !hide)
    ElMessage.success(hide ? '已隐藏' : '已恢复')
    await refreshAfterChange()
  } catch (error) {
    ElMessage.error(errorMessage(error, '操作失败'))
  } finally {
    setSubmitting(item.id, false)
  }
}

function onPageChange(next: number) {
  void router.push({ query: { ...route.query, page: next > 1 ? String(next) : undefined } })
}

function clearPostFilter() {
  void router.push({ query: { ...route.query, postId: undefined, page: undefined } })
}
</script>
