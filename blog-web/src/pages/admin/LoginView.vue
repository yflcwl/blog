<template>
  <div class="min-h-screen flex items-center justify-center px-4 py-16">
    <div class="glass-panel rounded-3xl w-full max-w-sm p-8 sm:p-10 view-enter">
      <h1 class="font-serif text-2xl font-semibold text-inkHeading text-center mb-1">登录</h1>
      <p class="text-sm text-inkMuted text-center mb-8">管理文章、分类和站点内容</p>

      <form class="space-y-5" @submit.prevent="submit">
        <div>
          <label for="username" class="block text-sm font-medium text-inkHeading mb-1.5">用户名</label>
          <input
            id="username"
            v-model="username"
            type="text"
            autocomplete="username"
            class="w-full rounded-xl bg-white/80 border border-white/90 px-4 py-2.5 text-sm text-inkHeading placeholder-inkMuted focus:outline-none focus:border-glacierPrimary focus:ring-2 focus:ring-glacierPrimary/20 transition"
            placeholder="用户名"
          />
        </div>

        <div>
          <label for="password" class="block text-sm font-medium text-inkHeading mb-1.5">密码</label>
          <input
            id="password"
            v-model="password"
            type="password"
            autocomplete="current-password"
            class="w-full rounded-xl bg-white/80 border border-white/90 px-4 py-2.5 text-sm text-inkHeading placeholder-inkMuted focus:outline-none focus:border-glacierPrimary focus:ring-2 focus:ring-glacierPrimary/20 transition"
            placeholder="密码"
          />
        </div>

        <p v-if="error" class="text-sm text-red-500" role="alert">{{ error }}</p>

        <button
          type="submit"
          :disabled="submitting"
          class="w-full rounded-xl brand-gradient text-white font-medium py-2.5 text-sm shadow-sm transition hover:opacity-95 disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {{ submitting ? '登录中…' : '登录' }}
        </button>
      </form>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '../../stores/auth'

const auth = useAuthStore()
const route = useRoute()
const router = useRouter()

const username = ref('')
const password = ref('')
const submitting = ref(false)
const error = ref('')

async function submit() {
  if (submitting.value) return
  error.value = ''
  submitting.value = true
  try {
    await auth.login(username.value, password.value)
    const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : '/admin/posts'
    await router.replace(redirect)
  } catch (e) {
    error.value = e instanceof Error ? e.message : '登录失败'
  } finally {
    submitting.value = false
  }
}
</script>
