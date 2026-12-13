<template>
  <div class="view-enter max-w-3xl mx-auto space-y-6">
    <section class="glass-panel rounded-3xl p-7 sm:p-11 space-y-7">
      <div class="flex items-center gap-5">
        <div
          v-if="initial"
          class="w-[72px] h-[72px] sm:w-20 sm:h-20 rounded-2xl brand-gradient text-white flex items-center justify-center font-serif text-3xl font-semibold shadow-md shrink-0"
        >
          {{ initial }}
        </div>
        <h1 class="font-serif text-2xl sm:text-3xl font-semibold text-inkHeading">关于</h1>
      </div>

      <p v-if="site.site.about" class="text-[15px] text-inkBody leading-relaxed whitespace-pre-line">{{ site.site.about }}</p>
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
