<template>
  <button
    type="button"
    data-theme-toggle
    class="action action-quiet action-icon"
    :aria-label="label"
    :title="label"
    @click="theme.toggle()"
  >
    <svg
      v-if="theme.isDark"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="4" stroke-width="1.8" />
      <path
        d="M12 2.5v2M12 19.5v2M4.7 4.7 6.1 6.1M17.9 17.9l1.4 1.4M2.5 12h2M19.5 12h2M4.7 19.3l1.4-1.4M17.9 6.1l1.4-1.4"
        stroke-width="1.8"
        stroke-linecap="round"
      />
    </svg>
    <svg
      v-else
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path
        d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5a8.5 8.5 0 1 0 10.7 10.7Z"
        stroke-width="1.8"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  </button>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useThemeStore } from '../stores/theme'

const theme = useThemeStore()
const label = computed(() => (theme.isDark ? '切换到浅色模式' : '切换到深色模式'))
</script>
