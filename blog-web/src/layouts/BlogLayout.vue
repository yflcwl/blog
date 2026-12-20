<template>
  <ReadingProgress v-if="route.name === 'post'" />
  <div v-if="isAuthPage" class="fixed top-4 right-4 z-40">
    <ThemeToggle />
  </div>
  <NavBar v-if="!isAuthPage" />
  <main
    v-if="!isAuthPage"
    class="journal-width pt-22 sm:pt-27 pb-18 min-h-[calc(100vh-112px)]"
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
import BackToTop from '../components/BackToTop.vue'
import NavBar from '../components/NavBar.vue'
import PageFooter from '../components/PageFooter.vue'
import ReadingProgress from '../components/ReadingProgress.vue'
import SearchModal from '../components/SearchModal.vue'
import ThemeToggle from '../components/ThemeToggle.vue'

const router = useRouter()
const route = useRoute()

// 登录 / 注册页不显示底部版权栏
const isAuthPage = computed(() => route.name === 'login' || route.name === 'register')

function openPost(post: PostSummary) {
  void router.push({ name: 'post', params: { slug: post.slug } })
}
</script>
