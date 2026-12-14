<template>
  <div class="view-enter space-y-10">
    <!-- 首页首屏：无外层白框，直接浮在海盐背景上 -->
    <section class="pt-2 sm:pt-4 pb-1 space-y-4 max-w-2xl">
      <div
        class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/55 backdrop-blur-md border border-white/85 text-xs font-medium text-[#0F766E] shadow-[0_4px_14px_rgba(102,212,200,0.16)]"
      >
        <span class="relative flex h-2 w-2">
          <span class="status-pulse-ring absolute inline-flex h-full w-full rounded-full bg-[#14B8A6]"></span>
          <span class="relative inline-flex rounded-full h-2 w-2 bg-[#14B8A6]"></span>
        </span>
        <span>持续更新中</span>
      </div>

      <h1
        v-if="heroTitle"
        class="text-[36px] sm:text-[42px] font-bold text-inkHeading tracking-tight leading-[1.15]"
      >
        {{ heroTitle }}
      </h1>

      <p v-if="site.site.intro" class="text-sm sm:text-base text-inkBody leading-relaxed max-w-xl">
        {{ site.site.intro }}
      </p>
    </section>

    <!-- 置顶推荐通栏大卡：第 1 页第一篇文章（优先置顶），打破均等网格 -->
    <RouterLink
      v-if="featured && featuredCategory"
      :to="{ name: 'post', params: { slug: featured.slug } }"
      class="glass-card rounded-3xl p-5 sm:p-7 grid grid-cols-1 lg:grid-cols-12 gap-7 items-center group"
    >
      <div class="lg:col-span-7 space-y-4 order-2 lg:order-1">
        <div class="flex flex-wrap items-center gap-2 text-xs">
          <span
            class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-gradient-to-r from-[#05A5FA]/15 to-[#66D4C8]/22 text-[#0369A1] border border-[#05A5FA]/25 font-medium"
          >
            <span class="w-1.5 h-1.5 rounded-full bg-[#05A5FA]"></span>
            置顶推荐
          </span>
          <span
            class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-medium"
            :class="featuredCategory.pillClass"
          >
            <span class="w-1.5 h-1.5 rounded-full" :class="featuredCategory.dotClass"></span>
            {{ featuredCategory.label }}
          </span>
          <span v-if="featured.publishedAt" class="font-mono text-inkMuted ml-1">
            {{ formatDate(featured.publishedAt) }}
          </span>
        </div>

        <h2
          class="text-xl sm:text-2xl font-bold text-inkHeading group-hover:text-glacierPrimary transition-colors leading-snug tracking-tight"
        >
          {{ featured.title }}
        </h2>

        <p class="text-sm sm:text-[15px] text-inkBody leading-relaxed line-clamp-2 sm:line-clamp-3">
          {{ featured.excerpt }}
        </p>

        <div class="pt-2 border-t border-slate-200/55 flex items-center justify-between text-xs text-inkMuted">
          <span v-if="featured.readMinutes > 0" class="font-mono">阅读约 {{ featured.readMinutes }} 分钟</span>
          <span v-else class="font-mono">精选阅读</span>
          <span
            class="text-glacierPrimary font-medium inline-flex items-center gap-1 group-hover:translate-x-1 transition-transform"
          >
            阅读全文 →
          </span>
        </div>
      </div>

      <!-- 海盐蓝绿 + 冰川晴空 抽象几何/水波 SVG 装饰画板 -->
      <div
        class="lg:col-span-5 h-48 sm:h-56 rounded-2xl relative overflow-hidden border border-white/90 order-1 lg:order-2 flex flex-col justify-between p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]"
      >
        <svg
          class="absolute inset-0 w-full h-full transition-transform duration-700 ease-out group-hover:scale-[1.04]"
          viewBox="0 0 440 250"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="seaSaltGlacierBg" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#E0FAF7" />
              <stop offset="40%" stop-color="#66D4C8" stop-opacity="0.78" />
              <stop offset="75%" stop-color="#38BDF8" stop-opacity="0.78" />
              <stop offset="100%" stop-color="#05A5FA" stop-opacity="0.86" />
            </linearGradient>
            <radialGradient id="glacierSkyGlow" cx="84%" cy="18%" r="55%">
              <stop offset="0%" stop-color="#BAE6FD" stop-opacity="0.95" />
              <stop offset="55%" stop-color="#38BDF8" stop-opacity="0.34" />
              <stop offset="100%" stop-color="#05A5FA" stop-opacity="0" />
            </radialGradient>
            <radialGradient id="seaSaltGlowMint" cx="18%" cy="22%" r="48%">
              <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.88" />
              <stop offset="55%" stop-color="#99F6E4" stop-opacity="0.48" />
              <stop offset="100%" stop-color="#66D4C8" stop-opacity="0" />
            </radialGradient>
            <linearGradient id="waveRibbon" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.60" />
              <stop offset="55%" stop-color="#E0F2FE" stop-opacity="0.45" />
              <stop offset="100%" stop-color="#CCFBF1" stop-opacity="0.62" />
            </linearGradient>
          </defs>

          <rect width="440" height="250" fill="url(#seaSaltGlacierBg)" />
          <rect width="440" height="250" fill="url(#glacierSkyGlow)" />
          <rect width="440" height="250" fill="url(#seaSaltGlowMint)" />

          <!-- 抽象几何圆环与斜切光带 -->
          <circle cx="96" cy="64" r="66" fill="#FFFFFF" fill-opacity="0.28" />
          <circle cx="96" cy="64" r="92" fill="none" stroke="#FFFFFF" stroke-opacity="0.40" stroke-width="1.2" />
          <circle cx="348" cy="66" r="46" fill="#BAE6FD" fill-opacity="0.42" />
          <circle cx="348" cy="66" r="74" fill="none" stroke="#FFFFFF" stroke-opacity="0.34" stroke-width="1" stroke-dasharray="4 6" />
          <polygon points="210,-10 315,-10 235,250 130,250" fill="#FFFFFF" fill-opacity="0.14" />

          <!-- 多层海盐冰川水波 -->
          <path
            d="M0,148 C82,102 174,196 276,138 C342,100 392,118 440,136 L440,250 L0,250 Z"
            fill="url(#waveRibbon)"
          />
          <path
            d="M0,180 C110,140 206,222 318,166 C368,141 408,154 440,168 L440,250 L0,250 Z"
            fill="#FFFFFF"
            fill-opacity="0.48"
          />
          <path
            d="M0,210 C124,182 238,242 356,202 C392,190 418,196 440,204 L440,250 L0,250 Z"
            fill="#FFFFFF"
            fill-opacity="0.70"
          />
          <path
            d="M0,152 C88,108 178,198 282,140 C346,104 396,120 440,138"
            fill="none"
            stroke="#FFFFFF"
            stroke-opacity="0.74"
            stroke-width="1.5"
          />
        </svg>

        <div class="relative z-10 flex items-center justify-between">
          <span
            class="font-mono text-[11px] px-2.5 py-0.5 rounded-full bg-white/45 backdrop-blur-md border border-white/75 text-inkHeading/80"
          >
            FEATURED
          </span>
          <span class="w-2.5 h-2.5 rounded-full bg-white/90 shadow-sm"></span>
        </div>

        <div
          class="relative z-10 w-12 h-12 rounded-2xl rotate-12 bg-white/35 backdrop-blur-md border border-white/80 self-end group-hover:scale-110 group-hover:rotate-6 transition-transform duration-500"
        ></div>
      </div>
    </RouterLink>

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

    <!-- 两列文章网格 -->
    <section v-else-if="posts.length > 0" class="grid grid-cols-1 md:grid-cols-2 gap-7">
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
import { RouterLink, useRoute } from 'vue-router'
import { getPosts } from '../api/posts'
import LoadState from '../components/LoadState.vue'
import Pagination from '../components/Pagination.vue'
import PostCard from '../components/PostCard.vue'
import { useFetch } from '../composables/useFetch'
import { pageNumber } from '../router/query'
import { useSiteStore } from '../stores/site'
import { getCategoryBadge } from '../utils/categoryStyle'
import { formatDate } from '../utils/formatDate'

const route = useRoute()
const site = useSiteStore()

const page = computed(() => pageNumber(route.query.page))

const list = useFetch(
  () => [page.value],
  () => getPosts({ page: page.value }),
)

const heroTitle = computed(() => site.site.tagline.trim() || site.site.name.trim())

// 第 1 页始终展示置顶推荐大卡：优先取标记为置顶的文章，否则取第一篇文章
const featured = computed(() => {
  if (page.value !== 1) return null
  const items = list.data.value?.list
  if (!items?.length) return null
  return items.find((post) => post.featured) ?? items[0]
})

const featuredCategory = computed(() => (featured.value ? getCategoryBadge(featured.value.tags) : null))

const posts = computed(() => list.data.value?.list.filter((post) => post !== featured.value) ?? [])

function retry() {
  void list.reload()
}
</script>
