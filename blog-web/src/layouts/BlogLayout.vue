<template>
  <ReadingProgress v-if="route.name === 'post'" />
  <BackgroundOrbs />
  <NavBar v-if="!isAuthPage" />
  <main
    v-if="!isAuthPage"
    class="mx-auto px-4 sm:px-6 pt-28 sm:pt-32 pb-20 min-h-screen"
    :class="route.name === 'post' ? 'max-w-7xl' : 'max-w-5xl'"
  >
    <RouterView />
  </main>
  <RouterView v-else />
  <PageFooter v-if="!isAuthPage" />
  <BackToTop v-if="!isAuthPage" />
  <SearchModal v-if="!isAuthPage" @select="openPost" />
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { RouterView, useRoute, useRouter } from 'vue-router'
import type { PostSummary } from '../api/posts'
import BackgroundOrbs from '../components/BackgroundOrbs.vue'
import BackToTop from '../components/BackToTop.vue'
import NavBar from '../components/NavBar.vue'
import PageFooter from '../components/PageFooter.vue'
import ReadingProgress from '../components/ReadingProgress.vue'
import SearchModal from '../components/SearchModal.vue'

const router = useRouter()
const route = useRoute()

// 登录 / 注册页不显示底部版权栏
const isAuthPage = computed(() => route.name === 'login' || route.name === 'register')

function openPost(post: PostSummary) {
  void router.push({ name: 'post', params: { slug: post.slug } })
}
</script>
