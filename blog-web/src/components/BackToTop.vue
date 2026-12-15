<template>
  <Teleport to="body">
    <el-backtop :right="20" :bottom="24" :visibility-height="260">
      <div
        class="w-10 h-10 rounded-full glass-capsule-nav flex items-center justify-center text-inkHeading hover:text-glacierPrimary hover:-translate-y-0.5 active:scale-95 transition-all"
      >
        <el-icon><Top /></el-icon>
      </div>
    </el-backtop>
  </Teleport>
</template>

<script setup lang="ts">
import { Top } from '@element-plus/icons-vue'
</script>
