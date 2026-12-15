<template>
  <div class="view-enter max-w-3xl mx-auto space-y-8">
    <header class="pt-2 sm:pt-4 space-y-2">
      <h1 class="text-3xl sm:text-4xl font-bold text-inkHeading tracking-tight">关于</h1>
    </header>

    <section class="glass-panel rounded-3xl p-7 sm:p-11 space-y-6">
      <div v-if="initial" class="flex items-center gap-4">
        <div
          class="w-16 h-16 rounded-2xl brand-gradient text-white flex items-center justify-center text-2xl font-bold shadow-[0_10px_24px_-6px_rgba(5,165,250,0.45)] shrink-0"
        >
          {{ initial }}
        </div>
        <div v-if="site.site.name" class="text-xl font-bold text-inkHeading tracking-tight">
          {{ site.site.name }}
        </div>
      </div>

      <p v-if="site.site.about" class="text-[15px] sm:text-base text-inkBody leading-[1.9] whitespace-pre-line">
        {{ site.site.about }}
      </p>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useSiteStore } from '../stores/site'

const site = useSiteStore()

// 名片左上角的方块里放站名的第一个字
const initial = computed(() => site.site.name.trim().charAt(0))
</script>
