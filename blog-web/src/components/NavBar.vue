<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useSiteStore } from '../stores/site'
import { useSearchModal } from '../composables/useSearchModal'
import { useReaderStore } from '../stores/reader'
import { lastListRoute } from '../stores/navigation'
import { activeNav, LIST_ROUTES } from '../router/navState'
import { projects } from '../data/projects'
import ThemeToggle from './ThemeToggle.vue'

const site = useSiteStore()
const reader = useReaderStore()
const route = useRoute()
const { open } = useSearchModal()

const NAV_LABELS = { home: '首页', archive: '归档', tags: '标签', series: '专栏', about: '关于' } as const

const current = computed(() => activeNav(route, lastListRoute.value))
const hasProjects = projects.length > 0

const nicknameDialogVisible = ref(false)
const nicknameInput = ref('')
const savingNickname = ref(false)

function openNicknameDialog() {
  nicknameInput.value = reader.nickname
  nicknameDialogVisible.value = true
}

async function saveNickname() {
  if (savingNickname.value) return
  const nickname = nicknameInput.value.trim()
  if (!nickname) {
    ElMessage.warning('请输入昵称')
    return
  }
  savingNickname.value = true
  try {
    await reader.updateNickname(nickname)
    nicknameDialogVisible.value = false
    ElMessage.success('昵称已更新')
  } catch (e) {
    ElMessage.error(e instanceof Error ? e.message : '修改失败')
  } finally {
    savingNickname.value = false
  }
}
</script>

<template>
  <header class="site-header fixed top-0 inset-x-0 z-40">
    <div class="journal-width flex items-center justify-between gap-2 h-16 sm:h-20">
      <RouterLink to="/" class="wordmark" aria-label="回到首页">
        <img src="../assets/mark.svg" alt="" width="29" height="25" />
        <span class="hidden sm:block truncate">{{ site.site.name || 'Blog' }}</span>
      </RouterLink>

      <nav class="flex items-center ml-auto gap-4 sm:gap-7 lg:gap-8" aria-label="主导航">
        <RouterLink
          v-for="name in LIST_ROUTES"
          :key="name"
          :to="name === 'home' ? '/' : `/${name}`"
          class="nav-item"
          :class="{ active: current === name }"
        >
          {{ NAV_LABELS[name] }}
        </RouterLink>
        <RouterLink
          v-if="hasProjects"
          to="/projects"
          class="nav-item"
          :class="{ active: route.name === 'projects' }"
        >
          项目
        </RouterLink>
      </nav>

      <div class="flex items-center gap-2 sm:gap-5 sm:ml-7 shrink-0">
        <ThemeToggle />
        <button
          type="button"
          data-search-trigger
          aria-label="搜索文章"
          title="搜索文章 (Ctrl / ⌘ + K)"
          class="action action-quiet action-icon"
          @click="open"
        >
          <svg width="18" height="18" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="10.5" cy="10.5" r="7.5" stroke-width="1.8" />
            <path d="m16 16 5 5" stroke-width="1.8" stroke-linecap="round" />
          </svg>
        </button>
        <template v-if="reader.isLoggedIn">
          <button
            type="button"
            data-nickname-trigger
            class="nickname-button"
            :title="reader.nickname"
            @click="openNicknameDialog"
          >
            {{ reader.nickname || '读者' }}
          </button>
          <RouterLink :to="{ name: 'me' }" class="action login-button" data-profile-link>
            <span class="hidden sm:inline">个人中心</span>
            <span class="sm:hidden">我的</span>
          </RouterLink>
          <button type="button" class="action login-button" @click="reader.logout()">退出</button>
        </template>
        <RouterLink v-else :to="{ name: 'login', query: { redirect: route.fullPath } }" class="action login-button">
          登录
        </RouterLink>
      </div>
    </div>
  </header>

  <el-dialog
    v-model="nicknameDialogVisible"
    title="修改昵称"
    width="360px"
    append-to-body
  >
    <el-form @submit.prevent="saveNickname">
      <el-form-item label="昵称">
        <el-input
          v-model="nicknameInput"
          maxlength="50"
          show-word-limit
          placeholder="请输入昵称"
          @keyup.enter="saveNickname"
        />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="nicknameDialogVisible = false">取消</el-button>
      <el-button type="primary" :loading="savingNickname" @click="saveNickname">保存</el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
.site-header {
  background: #edf5ffb8;
  backdrop-filter: blur(22px) saturate(145%);
  border-bottom: 1px solid #ffffff95;
}
.wordmark {
  display: flex;
  align-items: center;
  gap: 9px;
  color: var(--text-heading);
  font-size: 23px;
  font-weight: 650;
  letter-spacing: -.045em;
  max-width: 24%;
}
.nav-item {
  font-size: 14px;
  white-space: nowrap;
  color: #475c78;
  padding: 9px 0;
  position: relative;
  transition: color .2s;
}
.nav-item::after {
  content: "";
  position: absolute;
  inset: auto 0 0;
  height: 2px;
  border-radius: 3px;
  background: var(--blue-spectrum);
  transform: scaleX(0);
}
.nav-item.active::after, .nav-item:hover::after {
  transform: scaleX(1);
}
@media (prefers-reduced-motion: no-preference) {
  .nav-item::after, .wordmark img { transition: transform .32s var(--ease-out-expo); }
  .wordmark:hover img { transform: skew(-10deg) translateX(3px); }
}
.nav-item:hover, .nav-item.active {
  color: var(--color-primary);
}
.nav-item.active {
  font-weight: 600;
}
.login-button {
  height: 36px;
  --el-button-bg-color: #ffffffb3;
  --el-button-border-color: #ccdcf3;
}
.nickname-button {
  max-width: 7rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 14px;
  color: #475c78;
  padding: 6px 4px;
  border-radius: 8px;
  transition: color .2s, background .2s;
}
.nickname-button:hover {
  color: var(--color-primary);
  background: rgba(255, 255, 255, .65);
}
@media (max-width: 639px) {
  .wordmark img { width: 24px; }
  .login-button { padding-inline: 11px; height: 32px; font-size: 13px; }
  .nickname-button { max-width: 4.5rem; padding-inline: 2px; font-size: 12px; }
}
@media (max-width: 365px) {
  nav { gap: 9px; }
  .action-icon { width: 30px; }
  .wordmark img { width: 20px; }
}
</style>
