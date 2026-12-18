<template>
  <el-button
    :type="active ? 'primary' : 'default'"
    :aria-current="active ? 'page' : undefined"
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
  min-width: 34px;
  padding: 0 9px;
}
.pill-button + .pill-button {
  margin-left: 0;
}
</style>
