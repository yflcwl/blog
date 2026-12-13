<template>
  <nav v-if="pages > 1" class="flex items-center justify-center gap-3" aria-label="翻页">
    <PillButton :disabled="page <= 1" @click="go(page - 1)">← 上一页</PillButton>
    <PillButton :disabled="page >= pages" @click="go(page + 1)">下一页 →</PillButton>
  </nav>
</template>

<script setup lang="ts">
// 列表末尾的上一页和下一页。页码写进地址，刷新和前进后退都能回到原来的一页。
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PillButton from './PillButton.vue'

const props = defineProps<{
  page: number
  total: number
  size: number
}>()

const route = useRoute()
const router = useRouter()

const pages = computed(() => Math.ceil(props.total / props.size))

function go(target: number) {
  void router.push({ query: { ...route.query, page: target > 1 ? String(target) : undefined } })
}
</script>
