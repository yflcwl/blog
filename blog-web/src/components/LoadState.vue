<template>
  <div v-if="state" class="flex items-center justify-center gap-4 py-16" role="status">
    <template v-if="state === 'failed'">
      <p class="text-sm text-inkBody">内容加载失败</p>
      <button
        type="button"
        class="action action-sm"
        @click="$emit('retry')"
      >
        <el-icon><RefreshRight /></el-icon>
        重试
      </button>
    </template>
    <p v-else class="text-sm text-inkMuted">{{ emptyText }}</p>
  </div>
</template>

<script setup lang="ts">
import { RefreshRight } from '@element-plus/icons-vue'

// 请求失败或没有内容时显示。state 为空时不显示任何内容。
withDefaults(
  defineProps<{
    state: 'failed' | 'empty' | null
    emptyText?: string
  }>(),
  { emptyText: '还没有内容' },
)

defineEmits<{
  retry: []
}>()
</script>
