<template>
  <div class="view-enter">
    <div class="flex flex-wrap items-center justify-between gap-2 mb-6">
      <div>
        <h1 class="text-2xl sm:text-3xl font-bold text-inkHeading tracking-tight">阅读看板</h1>
        <p class="text-sm text-inkMuted mt-1">查看今日与近 7 天的文章阅读次数</p>
      </div>
      <el-button data-dashboard-refresh :loading="dashboard.loading.value" @click="dashboard.reload()">
        刷新
      </el-button>
    </div>

    <div
      v-if="dashboard.loading.value && !dashboard.data.value"
      data-dashboard-loading
      class="glass-panel rounded-2xl px-6 py-10 text-center"
      role="status"
    >
      <p class="text-sm text-inkMuted">正在加载阅读数据…</p>
    </div>

    <LoadState
      v-else-if="!dashboard.data.value && dashboard.error.value"
      state="failed"
      @retry="dashboard.reload()"
    />

    <div v-else-if="report" class="space-y-5">
      <div data-dashboard-start class="glass-panel rounded-2xl px-5 py-4 space-y-1.5">
        <p class="text-sm text-inkBody">
          统计起始日：<span class="font-mono font-semibold text-inkHeading">{{ report.startDate }}</span>
        </p>
        <p class="text-xs text-inkMuted leading-relaxed">
          统计口径：仅统计公开文章正文成功展示后的阅读上报，同一浏览器对同一文章 30 分钟内只计一次，
          被忽略的上报不延长等待时间，跨午夜按时间差判断。看板展示的是阅读次数，不是独立访客；
          统计启用前的日期标记为“未采集”。今日与近 7 日合计包含已删除文章的历史次数，热门排行只展示当前公开文章。
        </p>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div data-dashboard-today class="glass-panel rounded-2xl px-5 py-4">
          <p class="text-xs text-inkMuted">今日阅读</p>
          <p class="text-3xl font-bold text-inkHeading font-mono mt-1">{{ report.todayCount }}</p>
        </div>
        <div data-dashboard-seven-day class="glass-panel rounded-2xl px-5 py-4">
          <p class="text-xs text-inkMuted">近 7 日阅读</p>
          <p class="text-3xl font-bold text-inkHeading font-mono mt-1">{{ report.sevenDayCount }}</p>
        </div>
      </div>

      <el-empty
        v-if="hasNoData"
        data-dashboard-empty
        description="近 7 天还没有阅读数据"
        :image-size="72"
      />

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section class="glass-panel rounded-2xl p-5">
          <h2 class="text-base font-semibold text-inkHeading mb-4">近 7 天阅读</h2>
          <div class="space-y-3">
            <div
              v-for="day in report.days"
              :key="day.date"
              data-dashboard-day
              :data-collected="day.collected ? 'true' : 'false'"
              class="grid grid-cols-[5.5rem_1fr_4rem] items-center gap-3 text-xs"
            >
              <span class="font-mono text-inkMuted">{{ day.date.slice(5) }}</span>
              <template v-if="day.collected">
                <div class="h-2.5 rounded-full bg-blue-50 overflow-hidden">
                  <div
                    class="h-full rounded-full bg-glacierPrimary transition-all"
                    :style="{ width: barWidth(day.count) }"
                  ></div>
                </div>
                <span class="text-right font-mono text-inkHeading">{{ day.count }}</span>
              </template>
              <template v-else>
                <span class="text-slate-400 text-[11px]">未采集</span>
                <span class="text-right font-mono text-slate-300">—</span>
              </template>
            </div>
          </div>
        </section>

        <section class="glass-panel rounded-2xl p-5">
          <h2 class="text-base font-semibold text-inkHeading mb-4">同期前五篇</h2>
          <ol v-if="report.topPosts.length" class="space-y-2.5 p-0 m-0 list-none">
            <li
              v-for="(post, index) in report.topPosts"
              :key="post.id"
              data-dashboard-top-post
              class="flex items-center gap-3 py-2 border-b border-slate-100 last:border-b-0"
            >
              <span class="w-6 h-6 shrink-0 rounded-full bg-glacierPrimary/8 text-glacierPrimary text-xs font-mono flex items-center justify-center">
                {{ index + 1 }}
              </span>
              <RouterLink
                :to="`/posts/${post.slug}`"
                class="min-w-0 flex-1 truncate text-sm font-medium text-inkHeading hover:text-glacierPrimary transition-colors"
              >
                {{ post.title }}
              </RouterLink>
              <span class="font-mono text-sm text-inkBody shrink-0">{{ post.count }}</span>
            </li>
          </ol>
          <el-empty
            v-else
            data-dashboard-top-empty
            description="近 7 天暂无公开文章阅读"
            :image-size="64"
          />
        </section>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { getAdminDashboard } from '../../api/adminDashboard'
import LoadState from '../../components/LoadState.vue'
import { useFetch } from '../../composables/useFetch'

const dashboard = useFetch(() => 0, getAdminDashboard)
const report = computed(() => dashboard.data.value)

const hasNoData = computed(() => {
  const value = report.value
  if (!value) return false
  return value.todayCount === 0
    && value.sevenDayCount === 0
    && value.topPosts.length === 0
    && value.days.every((day) => day.count === 0)
})

const maxDayCount = computed(() => {
  const days = report.value?.days ?? []
  return Math.max(1, ...days.map((day) => day.count))
})

function barWidth(count: number): string {
  if (count <= 0) return '0%'
  return `${Math.min(100, Math.round((count / maxDayCount.value) * 100))}%`
}
</script>
