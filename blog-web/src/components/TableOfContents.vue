<template>
  <div class="glass-panel rounded-2xl p-5 space-y-3">
    <div class="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-inkMuted">
      <span class="w-1.5 h-1.5 rounded-full bg-glacierSecondary"></span>
      <span>文章目录</span>
    </div>
    <nav class="space-y-1">
      <a
        v-for="heading in headings"
        :key="heading.id"
        :href="`#${heading.id}`"
        class="toc-link"
        :class="[heading.level === 3 ? 'pl-5' : '', heading.id === activeId ? 'active' : '']"
        @click.prevent="$emit('select', heading.id)"
      >
        {{ heading.text }}
      </a>
    </nav>
  </div>
</template>

<script setup lang="ts">
import type { Heading } from '../composables/useScrollSpy'

defineProps<{
  headings: Heading[]
  activeId: string | null
}>()

defineEmits<{
  /** 读者点击了一个目录项，参数是要跳转到的标题编号。 */
  select: [id: string]
}>()
</script>
