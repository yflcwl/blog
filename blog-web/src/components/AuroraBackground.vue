<template>
  <div class="aurora" :class="mode" aria-hidden="true">
    <div v-if="mode === 'home'" class="fibers">
      <GhostFibers
        :light-mode="!theme.isDark"
        glow-color="#2464e8"
        line-color="#1747c5"
        secondary-color="#00a6cd"
        gradient="along"
        :layers="2"
        :threads="mobile ? 36 : 64"
        :density="mobile ? .65 : 1"
        :dpr="mobile ? 1 : undefined"
        :rotation="12"
        :speed=".34"
        :particles=".22"
        :grain="0"
        :vignette="0"
        :brightness="1.35"
      />
    </div>
    <GradientAscii
      v-else-if="mode === 'auth'"
      :light-mode="!theme.isDark"
      :colors="['#235ed8', '#f4faff', '#9edcff', '#439cfa']"
      :cell-size="mobile ? 16 : 18"
      :density=".72"
      :glyph-opacity=".58"
      :gradient-opacity=".6"
      :speed=".52"
      :grain=".035"
      :dpr="mobile ? 1 : undefined"
    />
    <template v-else>
      <svg viewBox="0 0 1440 560" preserveAspectRatio="none">
        <defs>
          <linearGradient id="ice" x2="0" y2="1">
            <stop stop-color="#4e87ff" stop-opacity="0" />
            <stop offset=".68" stop-color="#60cfff" stop-opacity=".28" />
            <stop offset="1" stop-color="#fff" stop-opacity=".8" />
          </linearGradient>
        </defs>
        <path fill="url(#ice)" d="M0 90H1440V160C1060 165 900 590 0 305Z" />
        <path fill="url(#ice)" opacity=".65" d="M0 0H1440V330C960 545 560 65 0 420Z" />
        <path fill="none" stroke="white" opacity=".8" d="M0 322C900 597 1060 200 1440 178" />
      </svg>
      <ParticlesBg class="particles" color="#1665ec" :quantity="mobile ? 18 : 48" :staticity="75" :ease="28" />
    </template>
  </div>
</template>

<script setup lang="ts">
import { defineAsyncComponent } from 'vue'
import { useMediaQuery } from '@vueuse/core'
import ParticlesBg from './ParticlesBg.vue'
import { useThemeStore } from '../stores/theme'

// NXUI 官方组件按页面加载，源码与许可保留在 nxui 目录。
const GhostFibers = defineAsyncComponent(() => import('./nxui/ghost-fibers/GhostFibers.vue'))
const GradientAscii = defineAsyncComponent(() => import('./nxui/gradient-ascii/GradientAscii.vue'))

defineProps<{ mode: 'home' | 'post' | 'auth' }>()
const theme = useThemeStore()
const mobile = useMediaQuery('(max-width: 640px)')
</script>

<style scoped>
:global(#app) { isolation: isolate; }
.aurora {
  position: absolute;
  inset: 0 0 auto;
  height: 550px;
  overflow: hidden;
  z-index: -1;
  pointer-events: none;
  background: linear-gradient(120deg, #f5faff, #deedff 55%, #e5faff);
  mask-image: linear-gradient(black 52%, transparent);
}
.post { height: 330px; opacity: .52; }
.auth { position: fixed; height: 100%; mask-image: none; }
.particles { position: absolute; inset: 0; }
svg {
  position: absolute;
  inset: 0 -10%;
  width: 120%;
  height: 100%;
}
.home { background: linear-gradient(110deg, #f8fbff, #eaf5ff); }
.fibers {
  position: absolute;
  inset: 68px 0 0 24%;
  mask-image: linear-gradient(90deg, transparent 8%, #0002 30%, black 58%);
}
@media (max-width: 640px) {
  .home { height: 430px; }
  .fibers {
    inset: 110px -16% 0 0;
    mask-image: linear-gradient(90deg, transparent 30%, #0002 58%, black 84%);
  }
}
</style>
