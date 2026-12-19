<template>
  <div class="mt-8">
    <h2 class="text-base font-bold text-inkHeading mb-3">
      评论 <span v-if="comments.length" class="font-mono text-sm text-inkMuted">({{ comments.length }})</span>
    </h2>

    <!-- 发表评论：登录后才能输入 -->
    <div v-if="reader.isLoggedIn" class="mb-4">
      <el-input
        v-model="content"
        type="textarea"
        :rows="3"
        resize="vertical"
        placeholder="写下你的评论…"
      />
      <el-alert v-if="error" :title="error" type="error" :closable="false" class="mt-2" />
      <div class="flex justify-end mt-2">
        <el-button
          type="primary"
          size="small"
          :loading="submitting"
          :disabled="!content.trim()"
          @click="submit"
        >
          {{ submitting ? '发表中…' : '发表评论' }}
        </el-button>
      </div>
    </div>

    <!-- 未登录提示 -->
    <div v-else class="mb-4 px-3 py-2 rounded-lg bg-white/60 border border-white/80 text-xs text-inkMuted">
      {{ sessionExpired ? '登录已过期，请重新登录。' : '登录后才能发表评论。' }}
      <RouterLink
        :to="{ name: 'login', query: { redirect: route.fullPath } }"
        class="text-glacierPrimary hover:underline font-medium"
      >去登录</RouterLink>
    </div>

    <!-- 评论列表：区分加载中、加载失败、有数据和空列表 -->
    <div v-if="status === 'loading'" class="py-3 text-xs text-inkMuted" role="status">
      评论加载中…
    </div>
    <div v-else-if="status === 'failed'" class="flex items-center gap-3 py-3 text-xs text-inkMuted" role="status">
      <span>评论加载失败</span>
      <button
        type="button"
        class="text-glacierPrimary hover:underline font-medium"
        @click="load"
      >
        重试
      </button>
    </div>
    <div v-else-if="comments.length" class="space-y-3">
      <div
        v-for="comment in comments"
        :key="comment.id"
        class="flex items-start gap-3 p-4 rounded-2xl bg-white/55 hover:bg-white/85 border border-white/85 hover:border-slate-200/80 transition-colors"
      >
        <el-avatar :size="30" class="shrink-0 brand-gradient">
          {{ comment.nickname.slice(0, 1) }}
        </el-avatar>
        <div class="min-w-0">
          <div class="flex items-baseline gap-2">
            <span class="text-sm font-medium text-inkHeading">{{ comment.nickname }}</span>
            <span class="font-mono text-xs text-inkMuted">{{ formatDate(comment.createdAt) }}</span>
          </div>
          <p class="text-sm text-inkBody mt-0.5 whitespace-pre-wrap break-words">{{ comment.content }}</p>
        </div>
      </div>
    </div>

    <p v-else class="text-xs text-inkMuted">还没有评论，来抢沙发吧。</p>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import { addComment, getComments, type CommentItem } from '../api/posts'
import { ApiError } from '../api/http'
import { useReaderStore } from '../stores/reader'
import { formatDate } from '../utils/formatDate'
import {
  loadCommentDraft,
  removeCommentDraft,
  saveCommentDraft,
} from '../utils/commentDraft'

const props = defineProps<{ postId: string }>()

const reader = useReaderStore()
const route = useRoute()

type LoadStatus = 'loading' | 'success' | 'failed'

const comments = ref<CommentItem[]>([])
const content = ref('')
const submitting = ref(false)
const error = ref('')
const status = ref<LoadStatus>('loading')
const sessionExpired = ref(false)
// 请求序号：切换文章或发起新请求后，旧响应返回时直接丢弃
let loadRequest = 0
let submitRequest = 0
// 身份版本：账号或令牌变化时递增，用于丢弃旧身份的在途提交响应
let identityVersion = 0
let previousLoggedIn = reader.isLoggedIn
let previousAccount = reader.account
let previousToken = reader.token
let previousAccountKey = reader.accountKey

function isUnauthorizedError(error: unknown): boolean {
  if (error instanceof ApiError) {
    return error.status === 401
  }
  if (!error || typeof error !== 'object') {
    return false
  }
  const candidate = error as { name?: unknown; status?: unknown }
  return candidate.name === 'ApiError' && candidate.status === 401
}

function isCurrentSubmission(
  requestId: number,
  postId: string,
  token: string,
  account: string,
  draftKey: string,
  version: number,
): boolean {
  return (
    requestId === submitRequest &&
    postId === props.postId &&
    version === identityVersion &&
    reader.isLoggedIn &&
    reader.token === token &&
    reader.account === account &&
    reader.accountKey === draftKey
  )
}

function restoreDraft() {
  if (!reader.isLoggedIn) {
    return
  }
  content.value = loadCommentDraft(reader.accountKey, props.postId)
  sessionExpired.value = false
}

onMounted(() => {
  restoreDraft()
  void load()
})

watch(() => props.postId, () => {
  resetForPost()
  void load()
})

watch(
  () => [reader.isLoggedIn, reader.account, reader.token, reader.accountKey] as const,
  ([loggedIn, account, token, accountKey]) => {
    const wasLoggedIn = previousLoggedIn
    const priorAccount = previousAccount
    const priorToken = previousToken
    const priorAccountKey = previousAccountKey
    previousLoggedIn = loggedIn
    previousAccount = account
    previousToken = token
    previousAccountKey = accountKey
    identityVersion += 1
    submitting.value = false
    error.value = ''

    if (!wasLoggedIn && loggedIn) {
      content.value = loadCommentDraft(accountKey, props.postId)
      sessionExpired.value = false
      return
    }
    if (wasLoggedIn && !loggedIn) {
      if (reader.sessionEndReason === 'expired') {
        const text = content.value.trim()
        if (text) {
          saveCommentDraft(priorAccountKey, props.postId, text)
          content.value = ''
        }
        sessionExpired.value = true
      } else {
        content.value = ''
        sessionExpired.value = false
      }
      return
    }
    if (
      loggedIn &&
      wasLoggedIn &&
      (account !== priorAccount || token !== priorToken || accountKey !== priorAccountKey)
    ) {
      content.value = loadCommentDraft(accountKey, props.postId)
      sessionExpired.value = false
    }
  },
)

function resetForPost() {
  loadRequest += 1
  submitRequest += 1
  status.value = 'loading'
  comments.value = []
  error.value = ''
  submitting.value = false
  content.value = reader.isLoggedIn ? loadCommentDraft(reader.accountKey, props.postId) : ''
  if (reader.isLoggedIn) {
    sessionExpired.value = false
  }
}

async function load() {
  const requestId = ++loadRequest
  const postId = props.postId
  status.value = 'loading'
  comments.value = []
  try {
    const list = await getComments(postId)
    if (requestId !== loadRequest || postId !== props.postId) return
    comments.value = list
    status.value = 'success'
  } catch {
    if (requestId !== loadRequest || postId !== props.postId) return
    comments.value = []
    status.value = 'failed'
  }
}

async function submit() {
  if (submitting.value || !content.value.trim()) return
  error.value = ''
  const requestId = ++submitRequest
  const postId = props.postId
  const token = reader.token
  const account = reader.account
  const draftKey = reader.accountKey
  const version = identityVersion
  const text = content.value.trim()
  submitting.value = true
  try {
    const added = await addComment(postId, text, token)
    // 已发表成功：无论是否已切换文章或身份，都清理发起请求时对应的原草稿
    removeCommentDraft(draftKey, postId)
    if (!isCurrentSubmission(requestId, postId, token, account, draftKey, version)) return
    comments.value = [...comments.value, added]
    content.value = ''
    sessionExpired.value = false
    ElMessage.success('评论发表成功')
  } catch (e) {
    if (isUnauthorizedError(e)) {
      const expired = reader.expireSession(token)
      // 真实请求链路里 http 层可能已先清理会话，通过实际过期令牌兜底识别
      const tokenActuallyExpired =
        expired || (token !== '' && reader.lastExpiredToken === token)
      if (tokenActuallyExpired && text) {
        saveCommentDraft(draftKey, postId, text)
      }
      if (!tokenActuallyExpired) {
        return
      }
      if (requestId === submitRequest && postId === props.postId) {
        content.value = ''
        error.value = ''
        sessionExpired.value = true
      }
      return
    }
    if (!isCurrentSubmission(requestId, postId, token, account, draftKey, version)) return
    error.value = e instanceof Error ? e.message : '发表失败，请稍后再试'
  } finally {
    if (
      requestId === submitRequest &&
      postId === props.postId &&
      version === identityVersion
    ) {
      submitting.value = false
    }
  }
}
</script>
