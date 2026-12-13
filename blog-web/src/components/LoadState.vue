<template>
  <div class="glass-panel rounded-3xl p-10 text-center text-sm text-inkMuted space-y-4">
    <p>{{ state === 'failed' ? '内容加载失败' : emptyText }}</p>
    <PillButton v-if="state === 'failed'" @click="$emit('retry')">重试</PillButton>
  </div>
</template>

<script setup lang="ts">
// 请求失败或没有内容时显示。state 为空时不显示任何内容。
import PillButton from './PillButton.vue'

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
