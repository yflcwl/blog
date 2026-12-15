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
          round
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
      登录后才能发表评论。
      <RouterLink
        :to="{ name: 'login', query: { redirect: route.fullPath } }"
        class="text-glacierPrimary hover:underline font-medium"
      >去登录</RouterLink>
    </div>

    <!-- 评论列表 -->
    <div v-if="comments.length" class="space-y-3">
      <div
        v-for="comment in comments"
        :key="comment.id"
        class="flex items-start gap-3 p-4 rounded-2xl bg-white/55 hover:bg-white/85 border border-white/85 hover:border-slate-200/80 transition-colors"
      >
        <el-avatar :size="30" class="shrink-0 brand-gradient">
          {{ comment.username.slice(0, 1) }}
        </el-avatar>
        <div class="min-w-0">
          <div class="flex items-baseline gap-2">
            <span class="text-sm font-medium text-inkHeading">{{ comment.username }}</span>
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
import { onMounted, ref } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import { addComment, getComments, type CommentItem } from '../api/posts'
import { useReaderStore } from '../stores/reader'
import { formatDate } from '../utils/formatDate'

const props = defineProps<{ postId: string }>()

const reader = useReaderStore()
const route = useRoute()

const comments = ref<CommentItem[]>([])
const content = ref('')
const submitting = ref(false)
const error = ref('')

onMounted(load)

async function load() {
  try {
    comments.value = await getComments(props.postId)
  } catch {
    // 评论加载失败不打断阅读
    comments.value = []
  }
}

async function submit() {
  if (submitting.value || !content.value.trim()) return
  error.value = ''
  submitting.value = true
  try {
    const added = await addComment(props.postId, content.value.trim(), reader.token)
    comments.value = [...comments.value, added]
    content.value = ''
    ElMessage.success('评论发表成功')
  } catch (e) {
    error.value = e instanceof Error ? e.message : '发表失败，请稍后再试'
  } finally {
    submitting.value = false
  }
}
</script>
