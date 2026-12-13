<template>
  <button
    type="button"
    aria-label="回到顶部"
    class="fixed bottom-6 right-5 z-30 w-10 h-10 rounded-full glass-capsule-nav flex items-center justify-center text-inkHeading hover:text-glacierPrimary hover:-translate-y-1 transition-all duration-300 cursor-pointer"
    :class="visible ? 'opacity-100' : 'opacity-0 pointer-events-none'"
    @click="scrollTop"
  >
    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 15l7-7 7 7" />
    </svg>
  </button>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'

// 页面向下滚动超过这个距离后显示按钮
const SHOW_AT = 260

const visible = ref(false)

function update() {
  visible.value = window.scrollY > SHOW_AT
}

function scrollTop() {
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

onMounted(() => {
  update()
  window.addEventListener('scroll', update, { passive: true })
})
onBeforeUnmount(() => {
  window.removeEventListener('scroll', update)
})
</script>
