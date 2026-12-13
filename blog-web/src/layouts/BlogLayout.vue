<template>
  <ReadingProgress />
  <BackgroundOrbs />
  <NavBar />
  <main
    class="mx-auto px-4 sm:px-6 pt-28 sm:pt-32 pb-20 min-h-screen"
    :class="route.name === 'post' ? 'max-w-7xl' : 'max-w-5xl'"
  >
    <RouterView />
  </main>
  <PageFooter />
  <BackToTop />
  <SearchModal @select="openPost" />
  <Toast />
</template>

<script setup lang="ts">
import { RouterView, useRoute, useRouter } from 'vue-router'
import type { PostSummary } from '../api/posts'
import BackgroundOrbs from '../components/BackgroundOrbs.vue'
import BackToTop from '../components/BackToTop.vue'
import NavBar from '../components/NavBar.vue'
import PageFooter from '../components/PageFooter.vue'
import ReadingProgress from '../components/ReadingProgress.vue'
import SearchModal from '../components/SearchModal.vue'
import Toast from '../components/Toast.vue'

const router = useRouter()
const route = useRoute()

function openPost(post: PostSummary) {
  void router.push({ name: 'post', params: { slug: post.slug } })
}
</script>
