<template>
  <div class="view-enter">
    <!-- 首屏全屏垂直居中：左文右交互终端 + 底部向下滚动提示 -->
    <div class="min-h-screen -mt-28 sm:-mt-32 pt-28 sm:pt-32 pb-8 flex flex-col justify-between">
      <div class="my-auto py-4">
        <HeroGlassTerminal
          :title="heroTitle"
          :intro="site.site.intro"
          :posts="posts"
          :total-posts="list.data.value?.total ?? 0"
          @scroll-posts="scrollToPosts"
        />
      </div>

      <div class="flex justify-center pt-4">
        <button
          type="button"
          aria-label="向下滚动至最新文章"
          class="group inline-flex flex-col items-center gap-1.5 text-inkMuted hover:text-[#05A5FA] transition-colors cursor-pointer"
          @click="scrollToPosts"
        >
          <span class="font-mono text-[11px] tracking-widest uppercase">Latest Posts</span>
          <svg
            class="w-4 h-4 scroll-hint-float"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M19 9l-7 7-7-7"
            />
          </svg>
        </button>
      </div>
    </div>

    <!-- 文章列表区（首屏之下） -->
    <div id="latest-posts" ref="postsSectionRef" class="pt-6 space-y-10 scroll-mt-24">
      <LoadState
        v-if="!list.data.value && list.error.value"
        state="failed"
        @retry="retry"
      />

      <LoadState
        v-else-if="list.data.value && list.data.value.total === 0"
        state="empty"
        empty-text="还没有文章"
      />

      <section v-else-if="posts.length > 0" class="space-y-5">
        <div class="flex items-center gap-3 px-1">
          <span class="text-xs font-medium tracking-wider text-inkMuted uppercase">最新文章</span>
          <div class="h-px flex-1 bg-gradient-to-r from-slate-200/80 to-transparent"></div>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-7">
          <PostCard v-for="post in posts" :key="post.id" :post="post" />
        </div>
      </section>

      <Pagination
        v-if="list.data.value"
        :page="list.data.value.page"
        :total="list.data.value.total"
        :size="list.data.value.size"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { getPosts } from '../api/posts'
import HeroGlassTerminal from '../components/hero/HeroGlassTerminal.vue'
import LoadState from '../components/LoadState.vue'
import Pagination from '../components/Pagination.vue'
import PostCard from '../components/PostCard.vue'
import { useFetch } from '../composables/useFetch'
import { pageNumber } from '../router/query'
import { useSiteStore } from '../stores/site'

const route = useRoute()
const site = useSiteStore()
const postsSectionRef = ref<HTMLElement | null>(null)

const page = computed(() => pageNumber(route.query.page))

const list = useFetch(
  () => [page.value],
  () => getPosts({ page: page.value }),
)

const heroTitle = computed(() => site.site.tagline.trim() || site.site.name.trim())

const posts = computed(() => list.data.value?.list ?? [])

function scrollToPosts() {
  postsSectionRef.value?.scrollIntoView({ behavior: 'smooth' })
}

function retry() {
  void list.reload()
}
</script>

<style scoped>
@keyframes scrollHintFloat {
  0%,
  100% {
    transform: translateY(0);
  }
  50% {
    transform: translateY(5px);
  }
}

.scroll-hint-float {
  animation: scrollHintFloat 2.2s ease-in-out infinite;
}
</style>
