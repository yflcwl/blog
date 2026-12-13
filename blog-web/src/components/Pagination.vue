<template>
  <nav v-if="pages > 1" class="flex flex-wrap items-center justify-center gap-2" aria-label="翻页">
    <PillButton :disabled="page <= 1" @click="go(page - 1)">← 上一页</PillButton>
    <template v-for="(item, index) in items" :key="index">
      <PillButton v-if="item.kind === 'page'" :active="item.page === page" @click="go(item.page)">
        {{ item.page }}
      </PillButton>
      <span v-else class="px-1 text-sm text-inkMuted">…</span>
    </template>
    <PillButton :disabled="page >= pages" @click="go(page + 1)">下一页 →</PillButton>
  </nav>
</template>

<script setup lang="ts">
// 列表末尾的翻页：上一页、下一页和页码。页码写进地址，刷新和前进后退都能回到原来的一页。
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PillButton from './PillButton.vue'
import { pageItems } from '../utils/pagination'

const props = defineProps<{
  page: number
  total: number
  size: number
}>()

const route = useRoute()
const router = useRouter()

const pages = computed(() => Math.ceil(props.total / props.size))
const items = computed(() => pageItems(props.page, pages.value))

function go(target: number) {
  void router.push({ query: { ...route.query, page: target > 1 ? String(target) : undefined } })
}
</script>
