<template>
  <LoadState
    v-if="failure"
    :state="failure.status === 404 ? 'empty' : 'failed'"
    empty-text="文章不存在"
    @retry="article.reload()"
  />
  <PostArticle v-else-if="post" :key="post.slug" :post="post" :series-slug="seriesSlug" @return="returnToList" />
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getPost } from '../api/posts'
import { recordPostView } from '../api/views'
import LoadState from '../components/LoadState.vue'
import PostArticle from '../components/PostArticle.vue'
import { useFetch } from '../composables/useFetch'
import { listReturnTarget } from '../router/navState'
import { queryString } from '../router/query'
import { lastListRoute } from '../stores/navigation'
import { useSiteStore } from '../stores/site'
import { clearArticleMeta, setArticleMeta } from '../utils/pageMeta'
import { pageTitle } from '../utils/pageTitle'

const route = useRoute()
const router = useRouter()
const site = useSiteStore()

const slug = computed(() => String(route.params.slug))
const seriesSlug = computed(() => queryString(route.query.series) || null)
const article = useFetch(slug, () => getPost(slug.value))

/** 地址变化后、新文章加载完成之前，上一次的结果还在，不能把它当作当前文章。 */
const post = computed(() => (article.data.value?.slug === slug.value ? article.data.value : null))
const failure = computed(() => (post.value ? null : article.error.value))

watch(
  [() => post.value?.title ?? '', () => site.site.name],
  ([title, siteName]) => {
    document.title = pageTitle(title, siteName)
  },
  { immediate: true },
)

watch(
  post,
  (current) => {
    if (current) {
      setArticleMeta(current)
    } else {
      clearArticleMeta()
    }
  },
  { immediate: true },
)

let reportedViewPostId: string | null = null

function reportVisiblePostView() {
  const id = post.value?.id
  if (!id || document.visibilityState !== 'visible' || reportedViewPostId === id) {
    return
  }
  reportedViewPostId = id
  void recordPostView(id)
}

watch(
  () => post.value?.id,
  () => {
    reportedViewPostId = null
    reportVisiblePostView()
  },
  { immediate: true },
)

onMounted(() => {
  document.addEventListener('visibilitychange', reportVisiblePostView)
  reportVisiblePostView()
})

onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', reportVisiblePostView)
  clearArticleMeta()
})

function returnToList() {
  const target = listReturnTarget(window.history.state?.back, lastListRoute.value)
  if (target.kind === 'back') {
    router.back()
  } else {
    void router.push(target.path)
  }
}
</script>
