<template>
  <div class="glass-panel rounded-2xl p-5 space-y-3">
    <div class="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-inkMuted">
      <span class="w-1.5 h-1.5 rounded-full bg-glacierSecondary"></span>
      <span>文章目录</span>
    </div>
    <nav class="toc-nav">
      <template v-for="node in tree" :key="node.id">
        <a
          :href="`#${node.id}`"
          class="toc-link"
          :class="node.id === activeId ? 'active' : ''"
          @click.prevent="$emit('select', node.id)"
        >
          {{ node.text }}
        </a>
        <div v-if="node.children.length" class="toc-children">
          <a
            v-for="child in node.children"
            :key="child.id"
            :href="`#${child.id}`"
            class="toc-link toc-link-child"
            :class="child.id === activeId ? 'active' : ''"
            @click.prevent="$emit('select', child.id)"
          >
            {{ child.text }}
          </a>
        </div>
      </template>
    </nav>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { Heading } from '../composables/useScrollSpy'

interface TocNode extends Heading {
  children: TocNode[]
}

const props = defineProps<{
  headings: Heading[]
  activeId: string | null
}>()

defineEmits<{
  /** 读者点击了一个目录项，参数是要跳转到的标题编号。 */
  select: [id: string]
}>()

const tree = computed<TocNode[]>(() => {
  const roots: TocNode[] = []
  let currentParent: TocNode | null = null
  for (const heading of props.headings) {
    const node: TocNode = { ...heading, children: [] }
    if (heading.level === 2) {
      roots.push(node)
      currentParent = node
    } else if (currentParent) {
      currentParent.children.push(node)
    } else {
      roots.push(node)
    }
  }
  return roots
})
</script>
