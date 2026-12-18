<template>
  <div class="orbit" aria-hidden="true" @pointermove="tilt" @pointerleave="angle = ''">
    <svg viewBox="-205 -205 410 410" :style="{ transform: angle }" fill="none">
      <g stroke="#6096ef" stroke-width=".7">
        <circle r="180" opacity=".32" stroke-dasharray="2 6" />
        <ellipse rx="202" ry="94" transform="rotate(-32)" opacity=".4" />
        <path d="M-168-81h12m-6-6v12M152 97h12m-6-6v12" />
      </g>
      <g class="sculpture">
        <ellipse
          v-for="(ring, i) in rings"
          :key="i"
          :cx="ring.x"
          :cy="ring.y"
          :rx="ring.radius"
          ry="74"
          :transform="`rotate(${ring.turn} ${ring.x} ${ring.y})`"
          :stroke="ring.color"
          stroke-width="1.15"
        />
      </g>
      <g class="satellites">
        <circle cx="-156" cy="90" r="4" fill="#2764ec" />
        <circle cx="137" cy="-117" r="3" fill="#279cfc" />
        <circle cx="137" cy="-117" r="8" stroke="#279cfc" opacity=".32" />
      </g>
    </svg>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'

const angle = ref('')
const rings = Array.from({ length: 112 }, (_, i) => {
  const t = i * Math.PI * 2 / 112
  const wave = Math.sin(3 * t)
  const distance = 90 + 16 * wave
  return {
    x: distance * Math.cos(t),
    y: distance * Math.sin(t),
    radius: 47 + 19 * Math.cos(3 * t),
    turn: i * 360 / 112 + 35 * wave,
    color: `hsla(${216 + 19 * Math.sin(t + 0.6)}, 93%, ${53 + 8 * wave}%, .74)`,
  }
})

function tilt(event: PointerEvent) {
  if (event.pointerType !== 'mouse') return
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect()
  const x = (event.clientX - rect.left) / rect.width - .5
  const y = (event.clientY - rect.top) / rect.height - .5
  angle.value = `perspective(650px) rotateX(${-y * 32}deg) rotateY(${x * 32}deg)`
}
</script>

<style scoped>
.orbit { aspect-ratio: 1; }
svg { width: 100%; height: 100%; display: block; }
@media (prefers-reduced-motion: no-preference) {
  svg { transition: transform .6s ease-out; }
  .sculpture { animation: orbit 64s linear infinite; }
  .satellites { animation: orbit 32s linear infinite reverse; }
  @keyframes orbit { to { transform: rotate(360deg); } }
}
@media (prefers-reduced-motion: reduce) {
  svg { transform: none !important; }
}
</style>
