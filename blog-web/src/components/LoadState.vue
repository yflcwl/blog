<template>
  <el-result
    v-if="state === 'failed'"
    icon="error"
    title="内容加载失败"
    sub-title="请稍后重试"
  >
    <template #extra>
      <el-button type="primary" @click="$emit('retry')">重试</el-button>
    </template>
  </el-result>
  <el-empty v-else-if="state === 'empty'" :description="emptyText" />
</template>

<script setup lang="ts">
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
