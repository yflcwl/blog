<template>
  <section class="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center w-full">
    <!-- 左侧：流光大标题、简介与行动按钮 -->
    <div class="lg:col-span-5 space-y-5">
      <div
        class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/75 backdrop-blur-md border border-white text-xs font-medium text-[#0D9488] shadow-[0_2px_10px_rgba(5,165,250,0.08)]"
      >
        <span class="relative flex h-2 w-2">
          <span class="status-pulse-ring absolute inline-flex h-full w-full rounded-full bg-[#66D4C8]"></span>
          <span class="relative inline-flex rounded-full h-2 w-2 bg-[#0D9488]"></span>
        </span>
        <span>持续更新中</span>
      </div>

      <h1 class="text-[40px] sm:text-[48px] lg:text-[52px] font-bold tracking-tight leading-[1.12]">
        <span class="terminal-heading-gradient">
          {{ displayTitle }}
        </span>
      </h1>

      <p class="text-sm sm:text-[15px] text-inkBody leading-relaxed max-w-lg text-pretty">
        {{ displayIntro }}
      </p>

      <!-- 主次行动按钮 -->
      <div class="pt-1 flex flex-wrap items-center gap-3">
        <button
          type="button"
          class="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-gradient-to-r from-[#05A5FA] to-[#14B8A6] text-white text-sm font-medium shadow-[0_6px_20px_-4px_rgba(5,165,250,0.45)] hover:shadow-[0_10px_26px_-4px_rgba(5,165,250,0.55)] hover:-translate-y-0.5 active:scale-95 transition-all cursor-pointer"
          @click="emit('scroll-posts')"
        >
          <span>开始阅读</span>
          <span aria-hidden="true">↓</span>
        </button>

        <RouterLink
          to="/about"
          class="inline-flex items-center px-5 py-2.5 rounded-full bg-white/65 hover:bg-white/90 backdrop-blur-md border border-white/90 hover:border-[#05A5FA]/45 text-sm font-medium text-inkHeading hover:text-[#05A5FA] shadow-[0_2px_10px_rgba(15,23,42,0.04)] hover:-translate-y-0.5 active:scale-95 transition-all"
        >
          关于我
        </RouterLink>
      </div>
    </div>

    <!-- 右侧：3D 毛玻璃命令行终端 + 错位悬浮状态浮标 -->
    <div class="lg:col-span-7 relative">
      <!-- 错位悬浮微型毛玻璃状态浮标 -->
      <div
        class="pointer-events-none absolute -top-3.5 -right-1 sm:-right-3 z-20 inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/80 backdrop-blur-xl border border-white/95 shadow-[0_8px_24px_-6px_rgba(5,165,250,0.20),inset_0_1px_0_rgba(255,255,255,1)] font-mono text-[11px] text-[#334155]"
      >
        <span class="relative flex h-2 w-2">
          <span class="status-pulse-ring absolute inline-flex h-full w-full rounded-full bg-[#66D4C8]"></span>
          <span class="relative inline-flex rounded-full h-2 w-2 bg-[#0D9488]"></span>
        </span>
        <span v-if="totalPosts > 0">{{ totalPosts }} 篇文章</span>
        <span v-else>Online · Ready</span>
      </div>

      <div
        ref="cardRef"
        class="glass-panel rounded-2xl overflow-hidden h-[340px] flex flex-col transition-transform duration-300 ease-out will-change-transform shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_22px_54px_-16px_rgba(5,165,250,0.16),0_10px_28px_-10px_rgba(102,212,200,0.14)]"
        :style="tiltStyle"
        @mousemove="onCardMouseMove"
        @mouseleave="onCardMouseLeave"
        @click="focusInput"
      >
        <!-- 顶部标题栏：3 个海盐色圆点 + 极简等宽标题 + 极浅底部分割线 -->
        <div
          class="flex items-center justify-between px-4 py-2.5 border-b border-slate-200/50 bg-white/55 shrink-0"
        >
          <div class="flex items-center gap-1.5" aria-hidden="true">
            <span class="w-2.5 h-2.5 rounded-full bg-[#66D4C8]"></span>
            <span class="w-2.5 h-2.5 rounded-full bg-[#38BDF8]"></span>
            <span class="w-2.5 h-2.5 rounded-full bg-[#05A5FA]"></span>
          </div>

          <span class="font-mono text-[11px] text-inkMuted tracking-wide">guest@blog: ~</span>
          <span class="w-9" aria-hidden="true"></span>
        </div>

        <!-- 终端输出历史区（固定高度内垂直滚动） -->
        <div
          ref="outputRef"
          class="flex-1 overflow-y-auto px-4 py-3.5 font-mono text-[12.5px] leading-relaxed space-y-1.5"
        >
          <div
            v-for="item in lines"
            :key="item.id"
            class="term-line-in"
            :class="item.spacer ? 'pt-1.5' : ''"
            :style="item.delayMs ? { animationDelay: `${item.delayMs}ms` } : undefined"
          >
            <!-- 命令行 -->
            <div v-if="item.kind === 'command'" class="flex items-center gap-2">
              <span class="text-[#05A5FA] font-semibold select-none">$</span>
              <span class="text-[#05A5FA] font-medium">{{ item.text }}</span>
            </div>

            <!-- 普通文本输出 -->
            <div v-else-if="item.kind === 'text'" class="flex items-start gap-2 text-[#334155]">
              <span class="text-slate-400 select-none">&gt;</span>
              <span class="flex-1 break-words">{{ item.text }}</span>
            </div>

            <!-- 进度项输出 -->
            <div v-else-if="item.kind === 'progress'" class="flex items-start gap-2 text-[#334155]">
              <span class="text-slate-400 select-none">&gt;</span>
              <span class="flex-1 break-words">
                <span class="text-[#0D9488] font-medium">[{{ item.tag }}]</span>
                <span> {{ item.text }}</span>
              </span>
            </div>

            <!-- 可点击文章链接输出 -->
            <div v-else-if="item.kind === 'post-link'" class="flex items-start gap-2 text-[#334155]">
              <span class="text-slate-400 select-none">&gt;</span>
              <span class="flex-1 break-words">
                <span v-if="item.date" class="text-inkMuted mr-2">{{ item.date }}</span>
                <RouterLink
                  v-if="item.slug"
                  :to="{ name: 'post', params: { slug: item.slug } }"
                  class="text-[#0D9488] hover:text-[#05A5FA] underline decoration-[#66D4C8]/60 underline-offset-4 transition-colors"
                  @click.stop
                >
                  {{ item.text }}
                </RouterLink>
                <span v-else class="text-[#0D9488]">{{ item.text }}</span>
              </span>
            </div>

            <!-- 未定义命令温和提示 -->
            <div v-else-if="item.kind === 'error'" class="flex items-start gap-2 text-[#334155]/85">
              <span class="text-slate-400 select-none">&gt;</span>
              <span class="flex-1 break-words">{{ item.text }}</span>
            </div>
          </div>
        </div>

        <!-- 底部完全透明无边框输入行 + 快捷命令胶囊 -->
        <div
          class="border-t border-slate-200/50 bg-white/45 px-4 py-2.5 space-y-2 shrink-0"
          @click.stop
        >
          <form class="flex items-center gap-2 font-mono text-[12.5px]" @submit.prevent="submitCommand">
            <span class="text-[#05A5FA] font-semibold select-none">$</span>
            <div class="relative flex-1 flex items-center">
              <input
                ref="inputRef"
                v-model="commandInput"
                type="text"
                autocomplete="off"
                spellcheck="false"
                aria-label="输入终端命令"
                placeholder="输入命令或点击下方胶囊..."
                class="terminal-raw-input w-full bg-transparent border-0 outline-none focus:outline-none focus:ring-0 shadow-none appearance-none text-[#0F172A] placeholder:text-slate-400/80 font-mono text-[12.5px]"
              />
              <span
                v-if="!commandInput"
                class="pointer-events-none ml-0.5 inline-block w-1.5 h-3.5 bg-[#05A5FA]/85 rounded-[1px] animate-pulse"
                aria-hidden="true"
              ></span>
            </div>
          </form>

          <div class="flex flex-wrap items-center gap-1.5">
            <button
              v-for="cmd in quickCommands"
              :key="cmd"
              type="button"
              class="px-2.5 py-0.5 rounded-full bg-white/65 hover:bg-white/95 backdrop-blur-md border border-white/85 hover:border-[#05A5FA]/65 font-mono text-[11px] text-[#334155] hover:text-[#05A5FA] hover:-translate-y-0.5 hover:shadow-[0_4px_14px_rgba(5,165,250,0.22)] active:scale-95 transition-all cursor-pointer shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
              @click="runCommand(cmd)"
            >
              {{ cmd }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { getPosts, type PostSummary } from '../../api/posts'
import { formatDate } from '../../utils/formatDate'

const props = defineProps<{
  title: string
  intro: string
  posts: PostSummary[]
  totalPosts: number
}>()

const emit = defineEmits<{
  'scroll-posts': []
}>()

const router = useRouter()

const displayTitle = computed(() => props.title.trim() || 'Code, Notes & Craft.')
const displayIntro = computed(
  () => props.intro.trim() || '记录后端工程实践、系统架构思考与极简设计笔记。',
)

// 3D 鼠标跟随倾斜（最大倾角 4deg）
const cardRef = ref<HTMLElement | null>(null)
const rotateX = ref(0)
const rotateY = ref(0)

function onCardMouseMove(e: MouseEvent) {
  const el = cardRef.value
  if (!el) return
  const rect = el.getBoundingClientRect()
  const px = (e.clientX - rect.left) / rect.width - 0.5
  const py = (e.clientY - rect.top) / rect.height - 0.5
  rotateX.value = Math.max(-4, Math.min(4, -py * 8))
  rotateY.value = Math.max(-4, Math.min(4, px * 8))
}

function onCardMouseLeave() {
  rotateX.value = 0
  rotateY.value = 0
}

const tiltStyle = computed(() => ({
  transform: `perspective(1100px) rotateX(${rotateX.value.toFixed(2)}deg) rotateY(${rotateY.value.toFixed(2)}deg)`,
}))

type LineKind = 'command' | 'text' | 'progress' | 'post-link' | 'error'

interface TerminalLine {
  id: number
  kind: LineKind
  text: string
  tag?: string
  date?: string
  slug?: string
  spacer?: boolean
  delayMs?: number
}

let seq = 1
function makeLine(partial: Omit<TerminalLine, 'id'>): TerminalLine {
  seq += 1
  return { id: seq, ...partial }
}

const lines = ref<TerminalLine[]>([
  makeLine({ kind: 'command', text: 'whoami', delayMs: 40 }),
  makeLine({
    kind: 'text',
    text: '后端开发者 / 写代码也写笔记，偏爱底层原理与干净的设计。',
    delayMs: 180,
  }),
  makeLine({ kind: 'command', text: 'now --reading', spacer: true, delayMs: 360 }),
  makeLine({ kind: 'progress', tag: '进行中', text: '并发编程与内存模型笔记', delayMs: 520 }),
  makeLine({ kind: 'progress', tag: '进行中', text: 'AI Agent 工程架构拆解', delayMs: 680 }),
])

const quickCommands = ['whoami', 'now', 'latest', 'random', 'clear'] as const
const commandInput = ref('')
const outputRef = ref<HTMLElement | null>(null)
const inputRef = ref<HTMLInputElement | null>(null)
let navTimer: ReturnType<typeof setTimeout> | null = null

onBeforeUnmount(() => {
  if (navTimer) clearTimeout(navTimer)
})

function focusInput() {
  inputRef.value?.focus()
}

async function scrollToBottom() {
  await nextTick()
  if (outputRef.value) {
    outputRef.value.scrollTop = outputRef.value.scrollHeight
  }
}

async function resolveAvailablePosts(): Promise<PostSummary[]> {
  if (props.posts.length > 0) return props.posts
  try {
    const res = await getPosts({ page: 1 })
    return res.list ?? []
  } catch {
    return []
  }
}

async function runCommand(raw: string) {
  const trimmed = raw.trim()
  if (!trimmed) return

  const cmd = trimmed.toLowerCase()
  if (cmd === 'clear') {
    lines.value = []
    commandInput.value = ''
    return
  }

  lines.value.push(makeLine({ kind: 'command', text: trimmed, spacer: lines.value.length > 0 }))
  commandInput.value = ''
  await scrollToBottom()

  if (cmd === 'whoami') {
    lines.value.push(
      makeLine({
        kind: 'text',
        text: '后端开发者 / 写代码也写笔记，偏爱底层原理与干净的设计。',
      }),
    )
  } else if (cmd === 'now' || cmd === 'now --reading') {
    lines.value.push(
      makeLine({ kind: 'progress', tag: '进行中', text: '并发编程与内存模型笔记' }),
      makeLine({ kind: 'progress', tag: '进行中', text: 'AI Agent 工程架构拆解' }),
    )
  } else if (cmd === 'latest') {
    const available = await resolveAvailablePosts()
    const top3 = available.slice(0, 3)
    if (top3.length === 0) {
      lines.value.push(makeLine({ kind: 'text', text: '暂无已发布文章。' }))
    } else {
      for (const post of top3) {
        lines.value.push(
          makeLine({
            kind: 'post-link',
            date: post.publishedAt ? formatDate(post.publishedAt) : '',
            text: post.title,
            slug: post.slug,
          }),
        )
      }
    }
  } else if (cmd === 'random') {
    const available = await resolveAvailablePosts()
    if (available.length === 0) {
      lines.value.push(makeLine({ kind: 'text', text: '暂无可打开的已发布文章。' }))
    } else {
      const picked = available[Math.floor(Math.random() * available.length)]
      lines.value.push(
        makeLine({
          kind: 'post-link',
          text: `正在打开《${picked.title}》...`,
          slug: picked.slug,
        }),
      )
      if (navTimer) clearTimeout(navTimer)
      navTimer = setTimeout(() => {
        void router.push({ name: 'post', params: { slug: picked.slug } })
      }, 400)
    }
  } else {
    lines.value.push(
      makeLine({
        kind: 'error',
        text: 'command not found，试试点击下方快捷命令。',
      }),
    )
  }

  await scrollToBottom()
}

function submitCommand() {
  void runCommand(commandInput.value)
}
</script>

<style scoped>
@keyframes termLineFade {
  from {
    opacity: 0;
    transform: translateY(4px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.term-line-in {
  opacity: 0;
  animation: termLineFade 0.24s cubic-bezier(0.22, 1, 0.36, 1) forwards;
}

@keyframes headingAuroraSweep {
  0% {
    background-position: 0% 50%;
  }
  50% {
    background-position: 100% 50%;
  }
  100% {
    background-position: 0% 50%;
  }
}

.terminal-heading-gradient {
  background-image: linear-gradient(115deg, #0f172a 0%, #05a5fa 38%, #66d4c8 66%, #0f172a 100%);
  background-size: 200% auto;
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  animation: headingAuroraSweep 9s ease-in-out infinite;
}

.terminal-raw-input:focus {
  outline: none !important;
  box-shadow: none !important;
  border-color: transparent !important;
}
</style>
