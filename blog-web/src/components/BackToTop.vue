<template>
  <Teleport to="body">
    <el-backtop :right="20" :bottom="24" :visibility-height="260">
      <button type="button" class="action action-icon" aria-label="回到顶部">
        <el-icon :size="18"><Top /></el-icon>
      </button>
    </el-backtop>
  </Teleport>
</template>

<script setup lang="ts">
import { Top } from '@element-plus/icons-vue'
</script>

<style scoped>
.el-backtop {
  border-radius: 12px;
  box-shadow: 0 4px 16px #233f6a17;
}
.action-icon {
  width: 100%;
  height: 100%;
  border-radius: inherit;
}
</style>
