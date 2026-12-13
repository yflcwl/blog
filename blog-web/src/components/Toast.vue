<template>
  <div
    class="fixed top-20 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-full glass-capsule-nav text-xs sm:text-sm font-medium text-inkHeading flex items-center gap-2 transition-all duration-300"
    :class="visible ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-2 pointer-events-none'"
    role="status"
  >
    <span class="w-2 h-2 rounded-full brand-dot"></span>
    <span>{{ message }}</span>
  </div>
</template>

<script setup lang="ts">
import { useToast } from '../composables/useToast'

const { message, visible } = useToast()
</script>
