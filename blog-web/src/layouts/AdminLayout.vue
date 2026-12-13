<template>
  <main class="max-w-5xl mx-auto px-4 sm:px-6 py-10 min-h-screen">
    <RouterView />
  </main>
  <Toast />
</template>

<script setup lang="ts">
import { RouterView } from 'vue-router'
import Toast from '../components/Toast.vue'
</script>
