<template>
  <div class="w-full max-w-sm">
    <div class="glass-panel rounded-3xl w-full p-8 sm:p-10 view-enter">
      <div class="flex justify-center mb-3">
        <span class="w-3 h-3 rounded-full brand-dot"></span>
      </div>
      <h1 class="text-2xl font-bold text-inkHeading text-center mb-1 tracking-tight">登录</h1>
      <p class="text-sm text-inkMuted text-center mb-8">管理文章和站点内容</p>

      <el-form :model="form" label-position="top" size="large" @submit.prevent="submit">
        <el-form-item label="用户名">
          <el-input v-model="form.username" placeholder="用户名" autocomplete="username" />
        </el-form-item>
        <el-form-item label="密码">
          <el-input
            v-model="form.password"
            type="password"
            show-password
            autocomplete="current-password"
            placeholder="密码"
            @keyup.enter="submit"
          />
        </el-form-item>

        <el-alert v-if="error" :title="error" type="error" :closable="false" class="mb-4" />

        <el-button
          type="primary"
          size="large"
          class="w-full brand-button"
          :loading="submitting"
          @click="submit"
        >
          {{ submitting ? '登录中…' : '登录' }}
        </el-button>
      </el-form>
    </div>
  </div>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '../../stores/auth'

const auth = useAuthStore()
const route = useRoute()
const router = useRouter()

const form = reactive({ username: '', password: '' })
const submitting = ref(false)
const error = ref('')

async function submit() {
  if (submitting.value) return
  error.value = ''
  submitting.value = true
  try {
    await auth.login(form.username, form.password)
    const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : '/admin/posts'
    await router.replace(redirect)
  } catch (e) {
    error.value = e instanceof Error ? e.message : '登录失败'
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped>
.brand-button {
  --el-button-bg-color: var(--gradient-brand);
  --el-button-border-color: transparent;
  --el-button-text-color: #fff;
  --el-button-hover-bg-color: var(--gradient-brand);
  --el-button-hover-border-color: transparent;
  --el-button-hover-text-color: #fff;
  --el-button-active-bg-color: var(--gradient-brand);
  --el-button-active-border-color: transparent;
}
</style>
