<template>
  <div class="favorite-action flex flex-col items-center gap-1.5 max-w-full" data-favorite-action>
    <el-button
      data-favorite-button
      class="favorite-button max-w-full"
      :type="favorited ? 'primary' : 'default'"
      size="large"
      :loading="loading || pending"
      :disabled="loading || pending || failed"
      :aria-pressed="favorited ? 'true' : 'false'"
      @click="toggle"
    >
      <span
        v-if="!loading && !pending"
        class="text-base leading-none"
        aria-hidden="true"
      >
        {{ favorited ? '★' : '☆' }}
      </span>
      <span class="text-sm font-medium ml-1">{{ label }}</span>
    </el-button>

    <div
      v-if="failed && !pending"
      class="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs text-red-500"
      role="alert"
      data-favorite-error
    >
      <span>收藏状态未确认</span>
      <button
        type="button"
        data-favorite-retry
        class="text-glacierPrimary hover:underline font-medium"
        @click="retry"
      >
        重试
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useFavorite } from '../composables/useFavorite'

const props = defineProps<{
  postId: string
}>()

const {
  loading,
  favorited,
  pending,
  failed,
  toggle,
  retry,
} = useFavorite(() => props.postId)

const label = computed(() => {
  if (loading.value) return '读取中…'
  if (pending.value) return '提交中…'
  return favorited.value ? '已收藏' : '收藏'
})
</script>

<style scoped>
.favorite-action,
.favorite-button {
  max-width: 100%;
}
</style>
