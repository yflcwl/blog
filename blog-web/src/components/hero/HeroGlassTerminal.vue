<template>
  <section class="hero">
    <OrbitArt class="hero-art" />
    <h1 v-if="title">{{ title }}</h1>
    <h1 v-else>Hello, <em>World.</em></h1>
    <p>{{ displayIntro }}</p>
    <div class="flex gap-3 items-center">
      <button type="button" class="action action-primary action-lg" @click="emit('scroll-posts')">
        开始阅读
        <svg viewBox="0 0 20 20" width="17" height="17" aria-hidden="true">
          <path d="M10 3v14m-6-6 6 6 6-6" />
        </svg>
      </button>
      <button type="button" class="action action-lg" aria-haspopup="dialog" @click="terminalOpen = true">
        <svg viewBox="0 0 20 20" width="17" height="17" aria-hidden="true">
          <rect x="1" y="2.5" width="18" height="15" rx="3" />
          <path d="m4.5 7 3 3-3 3m5 0h5" />
        </svg>
        打开终端
      </button>
    </div>
  </section>

  <el-dialog
    v-model="terminalOpen"
    title="guest@blog: ~"
    width="min(520px, 94vw)"
    align-center
    append-to-body
    @opened="inputRef?.focus()"
  >
    <!-- 终端输出历史区（固定高度内垂直滚动） -->
    <div
      ref="outputRef"
      role="log"
      class="h-54 overflow-y-auto px-4 py-3.5 font-mono text-[12.5px] leading-relaxed space-y-1.5"
    >
      <div
        v-for="item in lines"
        :key="item.id"
        class="term-line-in"
        :class="item.spacer ? 'pt-1.5' : ''"
        :style="item.delayMs ? { animationDelay: `${item.delayMs}ms` } : undefined"
      >
        <!-- 命令行 -->
        <div v-if="item.kind === 'command'" class="flex items-center gap-2 break-all">
          <span class="text-glacierPrimary font-semibold select-none">$</span>
          <span class="text-glacierPrimary font-medium">{{ item.text }}</span>
        </div>

        <!-- 普通文本输出 -->
        <div v-else-if="item.kind === 'text'" class="flex items-start gap-2 text-inkBody">
          <span class="text-slate-400 select-none">&gt;</span>
          <span class="flex-1 break-words">{{ item.text }}</span>
        </div>

        <!-- 进度项输出 -->
        <div v-else-if="item.kind === 'progress'" class="flex items-start gap-2 text-inkBody">
          <span class="text-slate-400 select-none">&gt;</span>
          <span class="flex-1 break-words">
            <span class="text-inkHeading font-medium">[{{ item.tag }}]</span>
            <span> {{ item.text }}</span>
          </span>
        </div>

        <!-- 可点击文章链接输出 -->
        <div v-else-if="item.kind === 'post-link'" class="flex items-start gap-2 text-inkBody">
          <span class="text-slate-400 select-none">&gt;</span>
          <span class="flex-1 break-words">
            <span v-if="item.date" class="text-inkMuted mr-2">{{ item.date }}</span>
            <RouterLink
              v-if="item.slug"
              :to="{ name: 'post', params: { slug: item.slug } }"
              class="text-inkHeading hover:text-glacierPrimary underline decoration-neutral-300 underline-offset-4 transition-colors"
              @click.stop
            >
              {{ item.text }}
            </RouterLink>
            <span v-else class="text-inkHeading">{{ item.text }}</span>
          </span>
        </div>

        <!-- 未定义命令温和提示 -->
        <div v-else-if="item.kind === 'error'" class="flex items-start gap-2 text-inkMuted">
          <span class="text-slate-400 select-none">&gt;</span>
          <span class="flex-1 break-words">{{ item.text }}</span>
        </div>
      </div>
    </div>
    <form class="border-t border-slate-200 px-4 pt-4" @submit.prevent="submitCommand">
      <label class="flex items-center gap-2 font-mono text-sm">
        <span class="text-glacierPrimary font-semibold">$</span>
        <input
          ref="inputRef"
          v-model="commandInput"
          type="text"
          autocomplete="off"
          spellcheck="false"
          aria-label="输入终端命令"
          placeholder="输入命令，或选择下方快捷命令"
          class="flex-1 min-w-0 bg-transparent"
        />
      </label>
      <div class="flex flex-wrap gap-2 mt-4">
        <button
          v-for="cmd in quickCommands"
          :key="cmd"
          type="button"
          class="action action-sm font-mono"
          @click="runCommand(cmd)"
        >
          {{ cmd }}
        </button>
      </div>
    </form>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { getPosts, type PostSummary } from '../../api/posts'
import OrbitArt from './OrbitArt.vue'
import { formatDate } from '../../utils/formatDate'

const props = defineProps<{
  title: string
  intro: string
  posts: PostSummary[]
}>()

const emit = defineEmits<{
  'scroll-posts': []
}>()

const router = useRouter()

const terminalOpen = ref(false)
const displayIntro = computed(
  () => props.intro.trim() || '记录技术，沉淀思考，偶尔写写生活。',
)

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
        text: '未知命令，请试试下方的快捷命令。',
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
.hero {
  position: relative;
  padding: clamp(54px, 6vw, 88px) 40% clamp(80px, 8vw, 110px) 0;
}
.hero-art {
  position: absolute;
  width: 39%;
  right: -1%;
  top: 47%;
  transform: translateY(-50%);
}
.hero-art::before {
  content: "";
  position: absolute;
  inset: -12% -15%;
  background-image: radial-gradient(#3978db40 1px, transparent 1px);
  background-size: 16px 16px;
  mask-image: radial-gradient(ellipse, transparent 26%, black 48%, transparent 72%);
  pointer-events: none;
}
h1 {
  font: 500 clamp(48px, 6.4vw, 82px)/1.12 var(--serif);
  letter-spacing: -.044em;
  color: var(--text-heading);
  overflow-wrap: anywhere;
  text-wrap: balance;
}
em {
  background: linear-gradient(108deg, #204bdd, #216eff 29%, #089fef 49%, #216eff 70%, #204bdd);
  background-size: 200% 100%;
  background-clip: text;
  color: transparent;
  padding-right: .06em;
  white-space: nowrap;
}
p {
  max-width: 42em;
  margin: 20px 0 28px;
  color: #49617e;
  text-wrap: pretty;
  font-size: 16px;
  line-height: 1.9;
  overflow-wrap: anywhere;
}
.hero svg {
  transition: transform .2s var(--ease-out-expo);
  fill: none;
  stroke: currentColor;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-width: 1.6;
}
@media (hover: hover) and (prefers-reduced-motion: no-preference) {
  .action-primary:hover svg { transform: translateY(2px); }
}
@media (max-width: 1100px) {
  .hero-art::before { inset-inline: 0; }
}
@media (max-width: 760px) {
  .hero { padding: 38px 0 60px; }
  .hero-art { width: 32%; top: 33%; }
  h1 { max-width: 65%; }
  p { max-width: 64%; }
}
@media (max-width: 639px) {
  .hero-art { width: 38%; right: -2%; top: 29%; }
  p { max-width: none; }
  .hero .action { padding-inline: 14px; }
  h1 { font-size: clamp(42px, 13.5vw, 68px); }
  p { font-size: 15px; margin: 16px 0 22px; }
}
@media (prefers-reduced-motion: no-preference) {
  em { animation: blueFlow 7s ease-in-out infinite alternate; }
  @keyframes blueFlow { to { background-position: 100% 0; } }
  .term-line-in { animation: termLineFade .24s ease-out backwards; }
  @keyframes termLineFade {
    from { opacity: 0; transform: translateY(4px); }
  }
}
@media (forced-colors: active) {
  em { color: CanvasText; }
}
</style>
