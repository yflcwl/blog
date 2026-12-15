<template>
  <div class="min-h-dvh flex items-center justify-center px-4 py-8">
    <div class="glass-panel rounded-3xl w-full max-w-sm p-8 sm:p-10 view-enter">
      <button
        type="button"
        class="group inline-flex items-center gap-1 text-sm text-inkMuted hover:text-glacierPrimary transition-colors mb-5 cursor-pointer"
        @click="goBack"
      >
        <el-icon class="w-4 h-4 group-hover:-translate-x-0.5 transition-transform"><ArrowLeft /></el-icon>
        返回
      </button>
      <div class="flex justify-center mb-3">
        <span class="w-3 h-3 rounded-full brand-dot"></span>
      </div>
      <h1 class="text-2xl font-bold text-inkHeading text-center mb-1 tracking-tight">欢迎回来</h1>
      <p class="text-sm text-inkMuted text-center mb-6">登录或注册后参与互动</p>

      <el-tabs v-model="mode" class="auth-tabs" @tab-change="onTabChange">
        <el-tab-pane label="登录" name="login" />
        <el-tab-pane label="注册" name="register" />
      </el-tabs>

      <!-- 登录表单 -->
      <el-form
        v-if="mode === 'login'"
        :model="loginForm"
        label-position="top"
        size="large"
        @submit.prevent="submitLogin"
      >
        <el-form-item label="用户名 / 邮箱">
          <el-input
            v-model="loginForm.account"
            placeholder="用户名或邮箱"
            autocomplete="username"
          />
        </el-form-item>
        <el-form-item label="密码">
          <el-input
            v-model="loginForm.password"
            type="password"
            show-password
            autocomplete="current-password"
            placeholder="密码"
            @keyup.enter="submitLogin"
          />
        </el-form-item>

        <el-alert v-if="error" :title="error" type="error" :closable="false" class="mb-4" />

        <el-button
          type="primary"
          size="large"
          class="w-full brand-button"
          :loading="submitting"
          @click="submitLogin"
        >
          {{ submitting ? '登录中…' : '登录' }}
        </el-button>
      </el-form>

      <!-- 注册表单 -->
      <el-form
        v-else
        :model="registerForm"
        label-position="top"
        size="large"
        @submit.prevent="submitRegister"
      >
        <el-form-item label="用户名">
          <el-input
            v-model="registerForm.username"
            placeholder="用于登录的用户名"
            autocomplete="username"
          />
        </el-form-item>
        <el-form-item label="邮箱">
          <el-input
            v-model="registerForm.email"
            type="email"
            placeholder="you@example.com"
            autocomplete="email"
          />
        </el-form-item>
        <el-form-item label="验证码">
          <div class="flex gap-2 w-full">
            <el-input
              v-model="registerForm.code"
              placeholder="6 位数字"
              maxlength="6"
              inputmode="numeric"
              autocomplete="one-time-code"
              class="flex-1"
            />
            <el-button
              class="shrink-0"
              :disabled="countdown > 0 || sending"
              @click="sendCode"
            >
              {{ countdown > 0 ? `${countdown}s` : sending ? '发送中…' : '获取验证码' }}
            </el-button>
          </div>
        </el-form-item>
        <el-form-item label="密码">
          <el-input
            v-model="registerForm.password"
            type="password"
            show-password
            autocomplete="new-password"
            placeholder="至少 6 位"
          />
        </el-form-item>

        <el-alert v-if="error" :title="error" type="error" :closable="false" class="mb-4" />
        <el-alert v-if="notice" :title="notice" type="success" :closable="false" class="mb-4" />

        <el-button
          type="primary"
          size="large"
          class="w-full brand-button"
          :loading="submitting"
          @click="submitRegister"
        >
          {{ submitting ? '注册中…' : '注册' }}
        </el-button>
      </el-form>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowLeft } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { register, sendRegisterCode } from '../api/register'
import { useReaderStore } from '../stores/reader'

const reader = useReaderStore()
const route = useRoute()
const router = useRouter()

const mode = ref<'login' | 'register'>(
  route.query.mode === 'register' || route.name === 'register' ? 'register' : 'login',
)

const loginForm = reactive({ account: '', password: '' })
const registerForm = reactive({ username: '', email: '', code: '', password: '' })

const sending = ref(false)
const submitting = ref(false)
const error = ref('')
const notice = ref('')

const countdown = ref(0)
let timer: ReturnType<typeof setInterval> | null = null

function switchMode(next: 'login' | 'register') {
  mode.value = next
  error.value = ''
  notice.value = ''
  // 同步到地址栏，方便刷新和分享
  if (next === 'register') {
    router.replace({ query: { mode: 'register' } })
  } else {
    router.replace({ query: {} })
  }
}

function onTabChange(name: unknown) {
  switchMode(name === 'register' ? 'register' : 'login')
}

function startCountdown() {
  countdown.value = 60
  timer = setInterval(() => {
    countdown.value -= 1
    if (countdown.value <= 0) {
      if (timer) clearInterval(timer)
      timer = null
    }
  }, 1000)
}

function goBack() {
  if (window.history.length > 1) {
    router.back()
  } else {
    router.replace('/')
  }
}

async function sendCode() {
  if (sending.value || countdown.value > 0) return
  error.value = ''
  notice.value = ''
  if (!registerForm.email) {
    error.value = '请先填写邮箱'
    return
  }
  sending.value = true
  try {
    await sendRegisterCode(registerForm.email)
    notice.value = '验证码已发送，请查收邮件'
    startCountdown()
  } catch (e) {
    error.value = e instanceof Error ? e.message : '发送失败'
  } finally {
    sending.value = false
  }
}

async function submitLogin() {
  if (submitting.value) return
  error.value = ''
  submitting.value = true
  try {
    await reader.login(loginForm.account, loginForm.password)
    const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : '/'
    await router.replace(redirect)
  } catch (e) {
    error.value = e instanceof Error ? e.message : '登录失败'
  } finally {
    submitting.value = false
  }
}

async function submitRegister() {
  if (submitting.value) return
  error.value = ''
  notice.value = ''
  submitting.value = true
  try {
    await register({
      username: registerForm.username,
      email: registerForm.email,
      code: registerForm.code,
      password: registerForm.password,
    })
    // 注册成功后切到登录，回填用户名、清空密码和验证码，并用轻提示通知用户
    loginForm.account = registerForm.username
    registerForm.code = ''
    registerForm.password = ''
    switchMode('login')
    ElMessage.success('注册成功，请登录')
  } catch (e) {
    error.value = e instanceof Error ? e.message : '注册失败'
  } finally {
    submitting.value = false
  }
}

onBeforeUnmount(() => {
  if (timer) clearInterval(timer)
})
</script>

<style scoped>
.brand-button {
  --el-button-bg-color: var(--color-primary);
  --el-button-border-color: var(--color-primary);
  --el-button-text-color: #fff;
  --el-button-hover-bg-color: var(--color-secondary);
  --el-button-hover-border-color: var(--color-secondary);
  --el-button-hover-text-color: #fff;
  --el-button-active-bg-color: var(--color-primary);
  --el-button-active-border-color: var(--color-primary);
}
/* 压缩表单项间距，让登录/注册卡片在视口内不溢出、保持垂直居中 */
.auth-tabs {
  margin-bottom: 8px;
}
.auth-tabs :deep(.el-tabs__nav-wrap::after) {
  height: 1px;
  background-color: rgba(255, 255, 255, 0.6);
}
.auth-tabs :deep(.el-tabs__item) {
  font-size: 14px;
  height: 40px;
  line-height: 40px;
}
.auth-tabs :deep(.el-tabs__active-bar) {
  background-color: var(--color-primary);
}
.auth-tabs :deep(.el-tabs__header) {
  margin-bottom: 12px;
}
:deep(.el-form-item) {
  margin-bottom: 14px;
}
:deep(.el-form-item__label) {
  padding-bottom: 4px;
  line-height: 20px;
}
</style>
