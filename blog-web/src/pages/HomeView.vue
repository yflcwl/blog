<template>
  <div class="view-enter space-y-10">
    <!-- 首屏：标题和说明来自站点配置，都为空时不显示 -->
    <section
      v-if="site.site.tagline || site.site.intro"
      class="glass-panel rounded-3xl px-6 sm:px-10 py-8 sm:py-10 flex items-center"
    >
      <div class="space-y-3.5 max-w-xl">
        <h1 v-if="site.site.tagline" class="font-serif text-2xl sm:text-3xl font-semibold text-inkHeading tracking-tight">
          {{ site.site.tagline }}
        </h1>
        <p v-if="site.site.intro" class="text-sm sm:text-[15px] text-inkBody leading-relaxed">{{ site.site.intro }}</p>
      </div>
    </section>

    <!-- 置顶文章通栏大卡：只在未筛选分类的第 1 页显示 -->
    <RouterLink
      v-if="featured"
      :to="{ name: 'post', params: { slug: featured.slug } }"
      class="glass-card rounded-3xl p-5 sm:p-7 grid grid-cols-1 lg:grid-cols-12 gap-7 items-center group"
    >
      <div class="lg:col-span-7 space-y-4 order-2 lg:order-1">
        <div class="flex items-center gap-2.5 text-xs">
          <span class="px-2.5 py-1 rounded-full bg-glacierSecondary/25 text-[#0F5257] font-medium">置顶</span>
          <span
            v-if="featured.categoryName"
            class="px-2.5 py-1 rounded-full bg-glacierPrimary/10 text-glacierPrimary font-medium"
          >
            {{ featured.categoryName }}
          </span>
          <span class="font-mono text-inkMuted">{{ formatDate(featured.publishedAt) }}</span>
        </div>
        <h2 class="font-serif text-xl sm:text-2xl font-semibold text-inkHeading group-hover:text-glacierPrimary transition-colors leading-snug">
          {{ featured.title }}
        </h2>
        <p class="text-sm sm:text-[15px] text-inkBody leading-relaxed line-clamp-2">{{ featured.excerpt }}</p>
        <div class="pt-1 flex items-center justify-between text-xs text-inkMuted">
          <span class="font-mono">阅读约 {{ featured.readMinutes }} 分钟</span>
          <span class="text-glacierPrimary font-medium inline-flex items-center gap-1 group-hover:translate-x-1 transition-transform">
            阅读全文 →
          </span>
        </div>
      </div>

      <div
        class="lg:col-span-5 h-48 sm:h-56 rounded-2xl relative overflow-hidden border border-white/90 order-1 lg:order-2 flex flex-col justify-between p-4"
      >
        <svg class="absolute inset-0 w-full h-full" viewBox="0 0 420 240" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id="glacierArtGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#D7F5F2" />
              <stop offset="50%" stop-color="#66D4C8" stop-opacity="0.72" />
              <stop offset="100%" stop-color="#05A5FA" stop-opacity="0.82" />
            </linearGradient>
          </defs>
          <rect width="420" height="240" fill="url(#glacierArtGrad)" />
          <circle cx="88" cy="54" r="78" fill="#FFFFFF" fill-opacity="0.42" />
          <path d="M0,165 C100,115 205,215 320,152 C365,128 395,142 420,150 L420,240 L0,240 Z" fill="#FFFFFF" fill-opacity="0.36" />
          <path d="M0,196 C125,155 225,235 345,184 C380,170 402,178 420,185 L420,240 L0,240 Z" fill="#FFFFFF" fill-opacity="0.58" />
        </svg>
        <div class="relative z-10 flex items-center justify-end">
          <span class="w-2.5 h-2.5 rounded-full bg-white/90 shadow-sm"></span>
        </div>
        <div class="relative z-10 w-14 h-14 rounded-full bg-white/35 backdrop-blur-md border border-white/80 self-end group-hover:scale-110 transition-transform duration-500"></div>
      </div>
    </RouterLink>

    <!-- 分类筛选 -->
    <section class="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
      <PillButton :active="category === ''" @click="selectCategory('')">全部</PillButton>
      <PillButton
        v-for="item in categories.data.value"
        :key="item.id"
        :active="category === item.slug"
        @click="selectCategory(item.slug)"
      >
        {{ item.name }}
      </PillButton>
    </section>

    <LoadState
      v-if="!list.data.value && (list.error.value || categories.error.value)"
      state="failed"
      @retry="retry"
    />

    <LoadState
      v-else-if="list.data.value && list.data.value.total === 0"
      state="empty"
      empty-text="还没有文章"
    />

    <!-- 两列文章网格 -->
    <section v-else class="grid grid-cols-1 md:grid-cols-2 gap-7">
      <PostCard v-for="post in posts" :key="post.id" :post="post" />
    </section>

    <Pagination
      v-if="list.data.value"
      :page="list.data.value.page"
      :total="list.data.value.total"
      :size="list.data.value.size"
    />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { getPosts } from '../api/posts'
import { getCategories } from '../api/taxonomy'
import LoadState from '../components/LoadState.vue'
import Pagination from '../components/Pagination.vue'
import PillButton from '../components/PillButton.vue'
import PostCard from '../components/PostCard.vue'
import { useFetch } from '../composables/useFetch'
import { pageNumber, queryString } from '../router/query'
import { useSiteStore } from '../stores/site'
import { formatDate } from '../utils/formatDate'

const route = useRoute()
const router = useRouter()
const site = useSiteStore()

const page = computed(() => pageNumber(route.query.page))
/** 当前筛选的分类地址名，空字符串表示全部。 */
const category = computed(() => queryString(route.query.category))

const categories = useFetch(() => 0, getCategories)
const list = useFetch(
  () => [page.value, category.value],
  () => getPosts({ page: page.value, category: category.value || undefined }),
)

const featured = computed(() =>
  page.value === 1 && category.value === '' ? (list.data.value?.list.find((post) => post.featured) ?? null) : null,
)
const posts = computed(() => list.data.value?.list.filter((post) => post !== featured.value) ?? [])

function selectCategory(slug: string) {
  // 切换分类后回到第 1 页，否则可能停在一个没有文章的页码上
  void router.push({ query: { category: slug || undefined } })
}

function retry() {
  void categories.reload()
  void list.reload()
}
</script>
