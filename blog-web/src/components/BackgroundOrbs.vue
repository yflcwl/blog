<template>
  <div class="fixed inset-0 pointer-events-none overflow-hidden -z-10" aria-hidden="true">
    <!-- 柔雾海盐蓝底层光斑 -->
    <div class="orb-tiffany absolute -top-36 -left-32 w-[42rem] h-[42rem] rounded-full"></div>
    <div class="orb-sky absolute top-[28%] -right-36 w-[44rem] h-[44rem] rounded-full"></div>
    <div class="orb-mist absolute -bottom-36 left-[18%] w-[38rem] h-[38rem] rounded-full"></div>

    <!-- 极淡点阵网格（边缘自然渐隐） -->
    <div
      class="absolute inset-0"
      style="
        background-image: radial-gradient(rgba(5, 165, 250, 0.14) 1px, transparent 1px);
        background-size: 24px 24px;
        mask-image: radial-gradient(ellipse 82% 76% at 50% 44%, #000 32%, transparent 100%);
        -webkit-mask-image: radial-gradient(ellipse 82% 76% at 50% 44%, #000 32%, transparent 100%);
      "
    ></div>

    <!-- 随鼠标平滑移动的柔和海盐光晕 -->
    <div
      class="absolute -translate-x-1/2 -translate-y-1/2 w-[520px] h-[520px] rounded-full transition-opacity duration-500 will-change-transform"
      :style="glowStyle"
    ></div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

const targetX = ref(0)
const targetY = ref(0)
const currentX = ref(0)
const currentY = ref(0)
const active = ref(false)
let rafId: number | null = null

function tick() {
  currentX.value += (targetX.value - currentX.value) * 0.1
  currentY.value += (targetY.value - currentY.value) * 0.1
  if (
    Math.abs(targetX.value - currentX.value) > 0.3 ||
    Math.abs(targetY.value - currentY.value) > 0.3
  ) {
    rafId = requestAnimationFrame(tick)
  } else {
    rafId = null
  }
}

function onPointerMove(e: MouseEvent) {
  targetX.value = e.clientX
  targetY.value = e.clientY
  if (!active.value) {
    currentX.value = e.clientX
    currentY.value = e.clientY
    active.value = true
  }
  if (rafId === null) {
    rafId = requestAnimationFrame(tick)
  }
}

function onPointerLeave() {
  active.value = false
}

onMounted(() => {
  window.addEventListener('mousemove', onPointerMove, { passive: true })
  document.addEventListener('mouseleave', onPointerLeave, { passive: true })
})

onBeforeUnmount(() => {
  window.removeEventListener('mousemove', onPointerMove)
  document.removeEventListener('mouseleave', onPointerLeave)
  if (rafId !== null) cancelAnimationFrame(rafId)
})

const glowStyle = computed(() => ({
  left: `${currentX.value}px`,
  top: `${currentY.value}px`,
  opacity: active.value ? 1 : 0,
  background:
    'radial-gradient(circle, rgba(102, 212, 200, 0.16) 0%, rgba(5, 165, 250, 0.11) 38%, rgba(255, 255, 255, 0) 72%)',
  filter: 'blur(42px)',
}))
</script>
