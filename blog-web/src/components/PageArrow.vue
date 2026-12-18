<template>
  <svg class="page-arrow" :class="{ previous }" viewBox="0 0 20 20" aria-hidden="true">
    <path :d="previous ? 'M17 10H3m6-6-6 6 6 6' : 'M3 10h14m-6-6 6 6-6 6'" />
  </svg>
</template>

<script setup lang="ts">
defineProps<{ previous?: boolean }>()
</script>

<style scoped>
.page-arrow {
  width: 18px;
  height: 18px;
  fill: none;
  stroke: var(--color-primary);
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}
button:disabled .page-arrow { stroke: currentColor; }
@media (hover: hover) and (prefers-reduced-motion: no-preference) {
  .page-arrow { transition: transform .2s var(--ease-out-expo); }
  :is(a, button:enabled):hover .page-arrow { transform: translateX(2px); }
  :is(a, button:enabled):hover .page-arrow.previous { transform: translateX(-2px); }
}
</style>
