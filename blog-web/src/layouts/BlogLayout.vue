<template>
  <BackgroundOrbs />
  <NavBar />
  <main class="max-w-5xl mx-auto px-4 sm:px-6 pt-28 sm:pt-32 pb-20 min-h-screen">
    <RouterView />
  </main>
  <PageFooter />
  <BackToTop />
  <Toast />
</template>

<script setup lang="ts">
import { RouterView } from 'vue-router'
import BackgroundOrbs from '../components/BackgroundOrbs.vue'
import BackToTop from '../components/BackToTop.vue'
import NavBar from '../components/NavBar.vue'
import PageFooter from '../components/PageFooter.vue'
import Toast from '../components/Toast.vue'
</script>
