<template>
  <div ref="home">
    <HomeHero v-if="page === 1" :title="heroTitle" :intro="site.site.intro" />

    <section id="latest-posts">
      <div class="flex items-center justify-between gap-3 pb-5 border-b border-slate-200">
        <div class="flex items-baseline gap-3">
          <h2 class="section-title text-xl font-semibold text-inkHeading">最新文章</h2>
          <span v-if="list.data.value" class="text-xs text-inkMuted">共 {{ list.data.value.total }} 篇</span>
        </div>
        <RouterLink to="/archive" class="inline-flex items-center gap-2 text-sm text-inkMuted hover:text-glacierPrimary">
          查看归档
          <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" aria-hidden="true">
            <path d="M3 10h14m-6-6 6 6-6 6" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </RouterLink>
      </div>
      <LoadState v-if="list.error.value" state="failed" @retry="list.reload()" />
      <div v-else-if="list.loading.value" class="space-y-8 py-8" role="status" aria-label="正在加载文章">
        <el-skeleton v-for="n in 2" :key="n" :rows="3" animated />
      </div>
      <LoadState v-else-if="!posts.length" state="empty" empty-text="还没有文章" />
      <div v-else>
        <PostCard v-for="post in posts" :key="post.id" :post="post" />
      </div>
      <Pagination
        v-if="list.data.value"
        class="mt-10"
        :page="list.data.value.page"
        :total="list.data.value.total"
        :size="list.data.value.size"
      />
    </section>
  </div>
</template>

<script setup lang="ts">
import { reveal } from '../utils/motion'
import { computed, ref, onMounted, onBeforeUnmount, watch } from 'vue'
import { useRoute } from 'vue-router'
import { getPosts } from '../api/posts'
import HomeHero from '../components/hero/HomeHero.vue'
import LoadState from '../components/LoadState.vue'
import Pagination from '../components/Pagination.vue'
import PostCard from '../components/PostCard.vue'
import { useFetch } from '../composables/useFetch'
import { pageNumber } from '../router/query'
import { useSiteStore } from '../stores/site'

const route = useRoute()
const site = useSiteStore()

const page = computed(() => pageNumber(route.query.page))

const list = useFetch(
  () => [page.value],
  () => getPosts({ page: page.value }),
)

const heroTitle = computed(() => site.site.tagline.trim() || site.site.name.trim())

const posts = computed(() => list.data.value?.list ?? [])

const home = ref<HTMLElement>()
const returning = document.documentElement.classList.contains('article-transition')
let stopIntro: (() => void) | undefined
let listStart = 0
onMounted(() => {
  if (!home.value || returning) return
  const items = home.value.querySelectorAll<HTMLElement>(
    '.hero h1:has(> span) > *, .hero h1:not(:has(> span)), .hero p, #latest-posts > :first-child',
  )
  stopIntro = reveal(Array.from(items))
  listStart = performance.now() + items.length * 65
})
onBeforeUnmount(() => stopIntro?.())

watch(posts, (_, previous, cleanup) => {
  if (!home.value || (returning && !previous.length)) return
  const cards = home.value.querySelectorAll<HTMLElement>('.post-link')
  const stop = reveal(Array.from(cards).slice(0, 5), Math.max(0, listStart - performance.now()))
  if (stop) cleanup(stop)
}, { flush: 'post' })
</script>
