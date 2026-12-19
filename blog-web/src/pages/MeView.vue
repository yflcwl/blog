<template>
  <div class="view-enter space-y-8">
    <header class="page-heading space-y-2">
      <h1 class="text-3xl sm:text-4xl font-bold text-inkHeading tracking-tight">个人中心</h1>
      <p class="text-sm text-inkMuted">查看账号信息与收藏的文章</p>
    </header>

    <section
      v-if="!reader.isLoggedIn"
      class="glass-card rounded-2xl p-6 sm:p-8 text-center space-y-4"
      data-login-required
    >
      <p class="text-sm text-inkBody">
        {{
          reader.sessionEndReason === 'expired'
            ? '登录已过期，请重新登录后查看个人中心。'
            : '登录后查看个人信息和收藏的文章。'
        }}
      </p>
      <RouterLink
        :to="{ name: 'login', query: { redirect: route.fullPath } }"
        class="action action-primary"
        data-login-link
      >
        去登录
      </RouterLink>
    </section>

    <template v-else>
      <section
        class="glass-card rounded-2xl p-5 sm:p-6 flex items-center gap-4"
        data-reader-profile
      >
        <el-avatar :size="48" class="shrink-0 brand-gradient text-lg">
          {{ avatarText }}
        </el-avatar>
        <div class="min-w-0 space-y-1">
          <p
            class="text-lg font-semibold text-inkHeading break-words"
            data-reader-nickname
          >
            {{ reader.nickname }}
          </p>
          <p
            v-if="reader.account"
            class="text-sm text-inkMuted break-all"
            data-reader-account
          >
            账号：{{ reader.account }}
          </p>
        </div>
      </section>

      <section class="space-y-5">
        <div class="flex items-baseline justify-between gap-3 pb-4 border-b border-slate-200">
          <h2 class="section-title text-xl font-semibold text-inkHeading">我的收藏</h2>
          <span v-if="listData && listData.total > 0" class="text-xs text-inkMuted shrink-0">
            共 {{ listData.total }} 篇
          </span>
        </div>

        <LoadState v-if="listError" state="failed" @retry="loadFavorites()" />

        <div
          v-else-if="listLoading"
          class="space-y-4 py-4"
          role="status"
          aria-label="正在加载收藏"
        >
          <el-skeleton v-for="n in 2" :key="n" :rows="2" animated />
        </div>

        <div
          v-else-if="listData && listData.list.length === 0"
          class="glass-card rounded-2xl px-5 py-12 text-center space-y-3"
          data-favorites-empty
        >
          <p class="text-sm text-inkMuted">还没有收藏的文章</p>
          <RouterLink
            :to="{ name: 'home' }"
            class="action action-primary action-sm"
            data-favorites-guide
          >
            去文章列表看看
          </RouterLink>
        </div>

        <template v-else-if="listData">
          <p
            v-if="cancelError"
            role="alert"
            data-cancel-error
            class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600"
          >
            {{ cancelError }}
          </p>

          <ul class="m-0 p-0 list-none space-y-3">
            <li
              v-for="item in listData.list"
              :key="item.id"
              :data-favorite-item="item.id"
              class="glass-card rounded-2xl px-4 sm:px-5 py-4"
            >
              <div class="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                <div class="min-w-0 flex-1 space-y-1.5">
                  <RouterLink
                    :to="{ name: 'post', params: { slug: item.slug } }"
                    :data-favorite-link="item.slug"
                    class="block min-w-0 group"
                  >
                    <h3 class="text-base sm:text-lg font-semibold leading-snug text-inkHeading group-hover:text-glacierPrimary transition-colors break-words">
                      {{ item.title }}
                    </h3>
                  </RouterLink>
                  <p
                    v-if="item.excerpt"
                    class="text-sm text-inkBody leading-relaxed line-clamp-2 break-words"
                  >
                    {{ item.excerpt }}
                  </p>
                </div>

                <div class="flex items-center gap-2 shrink-0 self-start sm:self-center">
                  <el-button
                    type="danger"
                    text
                    size="small"
                    :loading="isCancelling(item.id)"
                    :disabled="isCancelling(item.id)"
                    :data-unfavorite-button="item.id"
                    @click="cancelFavorite(item)"
                  >
                    取消收藏
                  </el-button>
                </div>
              </div>
            </li>
          </ul>

          <Pagination
            :page="listData.page"
            :total="listData.total"
            :size="listData.size"
          />
        </template>
      </section>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { FAVORITE_PAGE_SIZE, listFavorites, removeFavorite } from '../api/favorites'
import { ApiError } from '../api/http'
import type { PostSummary } from '../api/posts'
import type { PageResult } from '../api/types'
import LoadState from '../components/LoadState.vue'
import Pagination from '../components/Pagination.vue'
import { pageNumber } from '../router/query'
import { useReaderStore } from '../stores/reader'

function isUnauthorizedError(error: unknown): boolean {
  if (error instanceof ApiError) {
    return error.status === 401
  }
  if (!error || typeof error !== 'object') {
    return false
  }
  return (error as { status?: unknown }).status === 401
}

const reader = useReaderStore()
const route = useRoute()
const router = useRouter()

const page = computed(() => pageNumber(route.query.page))
const scopeKey = computed(() =>
  reader.isLoggedIn
    ? `${reader.account}\u0000${reader.token}\u0000${page.value}`
    : '',
)

const listResult = shallowRef<{ key: string; data: PageResult<PostSummary> } | null>(null)
const listFailure = shallowRef<{ key: string; error: unknown } | null>(null)
const cancelError = ref('')
const cancellingIds = ref<Set<string>>(new Set())

let loadRequest = 0
let scopeVersion = 0
let disposed = false

const listData = computed(() => {
  const result = listResult.value
  return result && result.key === scopeKey.value ? result.data : null
})
const listError = computed(() => {
  const failure = listFailure.value
  return failure && failure.key === scopeKey.value ? failure.error : null
})
const listLoading = computed(
  () => reader.isLoggedIn && !listData.value && !listError.value,
)
const avatarText = computed(() => reader.nickname.trim().slice(0, 1) || '读')

function isCancelling(postId: string): boolean {
  return cancellingIds.value.has(postId)
}

function setCancelling(postId: string, cancelling: boolean) {
  const next = new Set(cancellingIds.value)
  if (cancelling) {
    next.add(postId)
  } else {
    next.delete(postId)
  }
  cancellingIds.value = next
}

function isCurrentScope(
  version: number,
  key: string,
  token: string,
  account: string,
): boolean {
  return (
    !disposed &&
    version === scopeVersion &&
    key === scopeKey.value &&
    reader.isLoggedIn &&
    reader.token === token &&
    reader.account === account
  )
}

async function loadFavorites() {
  const requestId = ++loadRequest
  const key = scopeKey.value
  if (!reader.isLoggedIn) {
    listResult.value = null
    listFailure.value = null
    return
  }
  const token = reader.token
  const account = reader.account
  const requestPage = page.value
  listResult.value = null
  listFailure.value = null
  cancelError.value = ''
  try {
    const data = await listFavorites({ page: requestPage, size: FAVORITE_PAGE_SIZE }, token)
    if (
      disposed ||
      requestId !== loadRequest ||
      key !== scopeKey.value ||
      !reader.isLoggedIn ||
      reader.token !== token ||
      reader.account !== account
    ) {
      return
    }
    listResult.value = { key, data }
  } catch (error) {
    if (isUnauthorizedError(error)) {
      reader.expireSession(token)
      return
    }
    if (
      disposed ||
      requestId !== loadRequest ||
      key !== scopeKey.value ||
      !reader.isLoggedIn ||
      reader.token !== token ||
      reader.account !== account
    ) {
      return
    }
    listFailure.value = { key, error }
  }
}

async function cancelFavorite(item: PostSummary) {
  if (disposed || !reader.isLoggedIn || cancellingIds.value.has(item.id)) {
    return
  }
  const version = scopeVersion
  const key = scopeKey.value
  const token = reader.token
  const account = reader.account
  const requestPage = page.value
  const postId = item.id
  const wasOnlyItemOnPage =
    requestPage > 1 && (listData.value?.list.length ?? 0) === 1

  setCancelling(postId, true)
  cancelError.value = ''
  try {
    await removeFavorite(postId, token)
    if (!isCurrentScope(version, key, token, account)) {
      return
    }
    if (wasOnlyItemOnPage) {
      const previousPage = requestPage - 1
      await router.push({
        query: {
          ...route.query,
          page: previousPage > 1 ? String(previousPage) : undefined,
        },
      })
    } else {
      await loadFavorites()
    }
  } catch (error) {
    if (isUnauthorizedError(error)) {
      reader.expireSession(token)
      return
    }
    if (!isCurrentScope(version, key, token, account)) {
      return
    }
    cancelError.value = '取消收藏失败，请稍后重试'
  } finally {
    if (!disposed && version === scopeVersion) {
      setCancelling(postId, false)
    }
  }
}

watch(
  scopeKey,
  () => {
    scopeVersion += 1
    cancellingIds.value = new Set()
    cancelError.value = ''
    void loadFavorites()
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  disposed = true
  loadRequest += 1
  scopeVersion += 1
})
</script>
