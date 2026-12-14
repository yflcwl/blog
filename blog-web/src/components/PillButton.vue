<template>
  <el-button
    :type="active ? 'primary' : 'default'"
    round
    size="small"
    :disabled="disabled"
    class="pill-button"
  >
    <slot></slot>
  </el-button>
</template>

<script setup lang="ts">
// 筛选、翻页共用的胶囊按钮
defineProps<{
  active?: boolean
  disabled?: boolean
}>()
</script>

<style scoped>
.pill-button {
  --el-button-bg-color: rgba(255, 255, 255, 0.7);
  --el-button-border-color: rgba(255, 255, 255, 0.9);
  --el-button-text-color: var(--text-body);
  --el-button-hover-bg-color: #ffffff;
  --el-button-hover-border-color: var(--color-secondary);
  --el-button-hover-text-color: var(--text-heading);
  font-weight: 500;
  font-size: 12px;
  padding: 8px 16px;
}
</style>
