<template>
  <div ref="previewElement" class="prose-glacier" v-html="html"></div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useCodeBlocks } from '../composables/useCodeBlocks'
import { renderMarkdown } from '../utils/markdown'

const props = defineProps<{
  contentMd: string
}>()

const previewElement = ref<HTMLElement | null>(null)
const html = computed(() => renderMarkdown(props.contentMd))

useCodeBlocks(previewElement, html)
</script>
