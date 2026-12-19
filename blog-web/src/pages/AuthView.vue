<template>
  <div class="auth-page flex items-center justify-center px-4" :class="{ 'auth-page-register': mode === 'register' }">
    <div class="auth-panel view-enter" :class="mode === 'register' ? 'auth-panel-register p-4 sm:p-6' : 'p-6 sm:p-10'">
      <button
        type="button"
        class="action action-quiet action-sm group auth-back mb-5"
        @click="goBack"
      >
        <el-icon class="w-4 h-4 group-hover:-translate-x-0.5 transition-transform"><ArrowLeft /></el-icon>
        返回
      </button>
      <div class="auth-logo flex justify-center mb-3">
        <img src="../assets/mark.svg" width="30" height="25" alt="" />
      </div>
      <h1 class="auth-title text-2xl font-bold text-inkHeading text-center mb-1 tracking-tight">{{ mode === 'login' ? '欢迎回来' : '创建账号' }}</h1>
      <p class="auth-subtitle text-sm text-inkMuted text-center mb-6">登录或注册后参与互动</p>

      <el-tabs v-model="mode" stretch class="auth-tabs" @tab-change="onTabChange">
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
            :prefix-icon="User"
            placeholder="用户名或邮箱"
            autocomplete="username"
          />
        </el-form-item>
        <el-form-item label="密码">
          <el-input
            v-model="loginForm.password"
            :prefix-icon="Lock"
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
          class="w-full"
          :loading="submitting"
          @click="submitLogin"
        >
          {{ submitting ? '登录中…' : '登录' }}
        </el-button>
      </el-form>

      <!-- 注册表单 -->
      <el-form
        v-else
        class="register-form"
        :model="registerForm"
        label-position="top"
        size="large"
        @submit.prevent="submitRegister"
      >
        <div class="register-grid">
          <el-form-item label="用户名">
            <el-input
              v-model="registerForm.username"
              :prefix-icon="User"
              placeholder="用于登录的用户名"
              autocomplete="username"
            />
          </el-form-item>
          <el-form-item label="昵称">
            <el-input
              v-model="registerForm.nickname"
              :prefix-icon="User"
              placeholder="登录后显示的名字"
              maxlength="50"
              autocomplete="nickname"
            />
          </el-form-item>
        </div>
        <el-form-item label="邮箱">
          <el-input
            v-model="registerForm.email"
            :prefix-icon="Message"
            type="email"
            placeholder="you@example.com"
            autocomplete="email"
          />
        </el-form-item>
        <el-form-item label="验证码">
          <div class="flex gap-2 w-full">
            <el-input
              v-model="registerForm.code"
              :prefix-icon="Key"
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
            :prefix-icon="Lock"
            type="password"
            show-password
            autocomplete="new-password"
            placeholder="至少 6 位"
          />
        </el-form-item>

        <el-alert v-if="error" :title="error" type="error" :closable="false" class="register-alert" />
        <el-alert v-if="notice" :title="notice" type="success" :closable="false" class="register-alert" />

        <el-button
          type="primary"
          size="large"
          class="w-full"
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
import { onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowLeft, User, Lock, Message, Key } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { register, sendRegisterCode } from '../api/register'
import { useReaderStore } from '../stores/reader'

const APP_ORIGIN = 'http://app.local'
const AUTH_LOOP_PATHS = ['/login', '/register', '/admin/login']

/** 登录页只接受站内应用路径，拒绝外部地址、协议相对地址和认证页循环。 */
function sanitizeRedirect(raw: unknown): string {
  if (
    typeof raw !== 'string' ||
    !raw.startsWith('/') ||
    raw.startsWith('//') ||
    raw.includes('\\') ||
    /[\u0000-\u001f\u007f]/.test(raw)
  ) {
    return '/'
  }
  let parsed: URL
  try {
    parsed = new URL(raw, APP_ORIGIN)
  } catch {
    return '/'
  }
  if (parsed.origin !== APP_ORIGIN) {
    return '/'
  }
  let decodedPath: string
  try {
    decodedPath = decodeURIComponent(parsed.pathname)
  } catch {
    return '/'
  }
  if (
    !decodedPath.startsWith('/') ||
    decodedPath.startsWith('//') ||
    decodedPath.includes('\\')
  ) {
    return '/'
  }
  const normalizedPath = decodedPath.toLowerCase().replace(/\/+$/, '') || '/'
  if (
    AUTH_LOOP_PATHS.some(
      (path) => normalizedPath === path || normalizedPath.startsWith(`${path}/`),
    )
  ) {
    return '/'
  }
  return `${parsed.pathname}${parsed.search}${parsed.hash}`
}

const reader = useReaderStore()
const route = useRoute()
const router = useRouter()

function modeFromRoute(): 'login' | 'register' {
  if (
    route.name === 'register' ||
    route.path === '/register' ||
    route.path.startsWith('/register/')
  ) {
    return 'register'
  }
  if (route.name === 'login' || route.path === '/login' || route.path.startsWith('/login/')) {
    return route.query.mode === 'register' ? 'register' : 'login'
  }
  return route.query.mode === 'register' ? 'register' : 'login'
}

const mode = ref<'login' | 'register'>(modeFromRoute())

const loginForm = reactive({ account: '', password: '' })
const registerForm = reactive({ username: '', nickname: '', email: '', code: '', password: '' })

const sending = ref(false)
const submitting = ref(false)
const error = ref('')
const notice = ref('')

const countdown = ref(0)
let timer: ReturnType<typeof setInterval> | null = null

async function replaceModeRoute(next: 'login' | 'register') {
  const query = { ...route.query }
  delete query.mode
  await router.replace({
    path: next === 'register' ? '/register' : '/login',
    query,
    hash: route.hash,
  })
}

async function switchMode(next: 'login' | 'register') {
  mode.value = next
  error.value = ''
  notice.value = ''
  // 同步路由路径和地址栏，保留 redirect 等其他查询参数与 hash
  await replaceModeRoute(next)
}

function onTabChange(name: unknown) {
  void switchMode(name === 'register' ? 'register' : 'login')
}

watch(
  () => route.fullPath,
  () => {
    mode.value = modeFromRoute()
  },
)

onMounted(() => {
  // 兼容旧链接中的 mode 查询参数，统一改为 /login 或 /register
  if (typeof route.query.mode === 'string' && route.query.mode !== '') {
    void replaceModeRoute(mode.value)
  }
})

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
    const redirect = sanitizeRedirect(route.query.redirect)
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
  const nickname = registerForm.nickname.trim()
  if (!nickname) {
    error.value = '请输入昵称'
    return
  }
  submitting.value = true
  try {
    await register({
      username: registerForm.username,
      nickname,
      email: registerForm.email,
      code: registerForm.code,
      password: registerForm.password,
    })
    // 注册成功后切到登录，回填用户名、清空密码和验证码，并用轻提示通知用户
    loginForm.account = registerForm.username
    registerForm.code = ''
    registerForm.password = ''
    await switchMode('login')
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
.auth-page {
  height: 100dvh;
  overflow: hidden;
}

.auth-page .auth-panel {
  width: 100%;
  max-width: 440px;
}

.auth-panel-register {
  padding: 16px 20px;
}

.auth-panel-register .auth-back {
  margin-bottom: 8px;
}

.auth-panel-register .auth-logo {
  margin-bottom: 4px;
}

.auth-panel-register .auth-logo img {
  width: 24px;
  height: 20px;
}

.auth-panel-register .auth-title {
  font-size: 1.35rem;
  line-height: 1.35;
}

.auth-panel-register .auth-subtitle {
  margin-bottom: 10px;
  font-size: 13px;
}

.auth-panel-register .auth-tabs :deep(.el-tabs__header) {
  margin-bottom: 10px;
  padding: 3px;
  border-radius: 11px;
}

.auth-panel-register .auth-tabs :deep(.el-tabs__item) {
  height: 32px;
}

.auth-panel-register :deep(.el-form-item) {
  margin-bottom: 8px;
}

.auth-panel-register :deep(.el-form-item__label) {
  padding-bottom: 2px;
  line-height: 18px;
  font-size: 13px;
}

.auth-panel-register :deep(.el-input__wrapper),
.auth-panel-register :deep(.el-button) {
  min-height: 38px;
}

.auth-panel-register .auth-tabs :deep(.el-tabs__item) {
  line-height: 32px;
}

.auth-panel-register :deep(.el-button--primary) {
  margin-top: 2px;
}

.register-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  column-gap: 12px;
}

.register-alert {
  margin-bottom: 8px;
}

@media (min-width: 640px) {
  .register-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-height: 700px) {
  .auth-panel-register {
    padding-top: 10px;
    padding-bottom: 10px;
  }

  .auth-panel-register .auth-logo,
  .auth-panel-register .auth-subtitle {
    display: none;
  }

  .auth-panel-register .auth-back {
    margin-bottom: 4px;
  }
}

.auth-tabs :deep(.el-tabs__header) {
  margin-bottom: 20px;
  padding: 4px;
  background: #eaf2fd;
  border-radius: 13px;
}
.auth-tabs :deep(.el-tabs__nav-wrap::after),
.auth-tabs :deep(.el-tabs__active-bar) { display: none; }
.auth-tabs :deep(.el-tabs__item) {
  height: 36px;
  padding: 0;
  border-radius: 10px;
  color: #526985;
  transition: background-color .2s, color .2s, box-shadow .2s;
}
.auth-tabs :deep(.el-tabs__item:is(:hover, .is-active)) { color: var(--color-primary); }
.auth-tabs :deep(.el-tabs__item.is-active) {
  background: white;
  box-shadow: 0 2px 7px #204f9021;
}
:deep(.el-form-item) {
  margin-bottom: 14px;
}
:deep(.el-form-item__label) {
  padding-bottom: 4px;
  line-height: 20px;
}
</style>
