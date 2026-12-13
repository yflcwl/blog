<template>
  <div class="view-enter">
    <div class="flex items-center justify-between mb-6 gap-3 flex-wrap">
      <div class="flex items-center gap-3">
        <RouterLink
          :to="{ name: 'admin-posts' }"
          class="inline-flex items-center gap-2 px-4 py-2 rounded-full glass-panel hover:bg-white text-sm font-medium text-inkHeading hover:text-glacierPrimary transition cursor-pointer"
        >
          ← 返回列表
        </RouterLink>
        <span v-if="draft.data.value?.postId" class="font-mono text-xs text-inkMuted">#{{ draft.data.value.postId }}</span>
      </div>
      <div class="flex items-center gap-2">
        <span v-if="saving" class="text-xs text-inkMuted">保存中…</span>
        <button
          type="button"
          class="rounded-xl bg-white/80 hover:bg-white border border-white/90 text-inkHeading text-sm font-medium px-5 py-2 transition cursor-pointer disabled:opacity-60"
          :disabled="saving"
          @click="save"
        >
          保存草稿
        </button>
        <button
          type="button"
          class="rounded-xl brand-gradient text-white text-sm font-medium px-5 py-2 shadow-sm transition hover:opacity-95 cursor-pointer disabled:opacity-60"
          :disabled="saving || !draft.data.value"
          @click="publish"
        >
          发布
        </button>
      </div>
    </div>

    <LoadState v-if="!draft.data.value && draft.error.value" state="failed" @retry="draft.reload()" />

    <div v-else-if="draft.data.value" class="space-y-5">
      <div class="glass-panel rounded-2xl p-5 sm:p-6 space-y-5">
        <div>
          <label for="title" class="block text-sm font-medium text-inkHeading mb-1.5">标题</label>
          <input
            id="title"
            v-model="form.title"
            type="text"
            class="w-full rounded-xl bg-white/80 border border-white/90 px-4 py-2.5 text-base font-serif text-inkHeading placeholder-inkMuted focus:outline-none focus:border-glacierPrimary focus:ring-2 focus:ring-glacierPrimary/20 transition"
            placeholder="文章标题"
          />
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <label for="slug" class="block text-sm font-medium text-inkHeading mb-1.5">地址名（可选）</label>
            <input
              id="slug"
              v-model="form.slug"
              type="text"
              class="w-full rounded-xl bg-white/80 border border-white/90 px-4 py-2.5 text-sm text-inkHeading placeholder-inkMuted focus:outline-none focus:border-glacierPrimary focus:ring-2 focus:ring-glacierPrimary/20 transition"
              placeholder="留空则发布后使用文章编号"
            />
            <p class="mt-1 text-xs text-inkMuted">只能是小写字母、数字和连字符</p>
          </div>
          <div>
            <label for="category" class="block text-sm font-medium text-inkHeading mb-1.5">分类</label>
            <select
              id="category"
              v-model="form.categoryId"
              class="w-full rounded-xl bg-white/80 border border-white/90 px-4 py-2.5 text-sm text-inkHeading focus:outline-none focus:border-glacierPrimary focus:ring-2 focus:ring-glacierPrimary/20 transition cursor-pointer"
            >
              <option value="">未分类</option>
              <option v-for="category in categories.data.value ?? []" :key="category.id" :value="category.id">
                {{ category.name }}
              </option>
            </select>
          </div>
        </div>

        <div>
          <label for="excerpt" class="block text-sm font-medium text-inkHeading mb-1.5">摘要（可选）</label>
          <textarea
            id="excerpt"
            v-model="form.excerpt"
            rows="2"
            class="w-full rounded-xl bg-white/80 border border-white/90 px-4 py-2.5 text-sm text-inkHeading placeholder-inkMuted focus:outline-none focus:border-glacierPrimary focus:ring-2 focus:ring-glacierPrimary/20 transition resize-y"
            placeholder="显示在文章卡片上的简介"
          ></textarea>
        </div>

        <div>
          <label for="tags" class="block text-sm font-medium text-inkHeading mb-1.5">标签（可选）</label>
          <input
            id="tags"
            v-model="form.tags"
            type="text"
            class="w-full rounded-xl bg-white/80 border border-white/90 px-4 py-2.5 text-sm text-inkHeading placeholder-inkMuted focus:outline-none focus:border-glacierPrimary focus:ring-2 focus:ring-glacierPrimary/20 transition"
            placeholder="多个标签用逗号分隔，如：Java, 前端"
          />
        </div>

        <label class="flex items-center gap-2.5 cursor-pointer select-none">
          <input v-model="form.featured" type="checkbox" class="w-4 h-4 accent-[#05A5FA]" />
          <span class="text-sm text-inkHeading">发布后置顶显示</span>
        </label>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div class="glass-panel rounded-2xl overflow-hidden flex flex-col">
          <div class="px-5 py-3 border-b border-slate-200/70 text-xs font-medium text-inkMuted flex items-center justify-between">
            <span>Markdown</span>
            <span class="font-mono text-inkMuted/70">{{ form.contentMd.length }} 字</span>
          </div>
          <textarea
            v-model="form.contentMd"
            class="w-full flex-1 min-h-[24rem] bg-transparent px-5 py-4 font-mono text-sm text-inkBody leading-relaxed focus:outline-none resize-y"
            placeholder="用 Markdown 写正文…"
          ></textarea>
        </div>
        <div class="glass-panel rounded-2xl overflow-hidden">
          <div class="px-5 py-3 border-b border-slate-200/70 text-xs font-medium text-inkMuted">预览</div>
          <div class="px-5 py-4 min-h-[24rem]">
            <MarkdownPreview :content-md="form.contentMd" />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import {
  getDraft,
  listCategories,
  publishPost,
  saveDraft,
} from '../../api/admin'
import LoadState from '../../components/LoadState.vue'
import MarkdownPreview from '../../components/MarkdownPreview.vue'
import { useFetch } from '../../composables/useFetch'
import { showToast } from '../../composables/useToast'

const route = useRoute()
const router = useRouter()
const postId = route.params.id as string

const draft = useFetch(() => postId, () => getDraft(postId))
const categories = useFetch(() => true, () => listCategories())

const saving = ref(false)

// 编辑中的表单内容，从工作副本加载
const form = reactive({
  title: '',
  slug: '',
  excerpt: '',
  contentMd: '',
  categoryId: '',
  tags: '',
  featured: false,
})

/** 是否修改过但还没保存。用于离开时的提示。 */
const dirty = ref(false)

// 工作副本加载后填入表单，并记录作为“干净”的基准
const savedSnapshot = ref('')
watch(
  () => draft.data.value,
  (loaded) => {
    if (!loaded) return
    form.title = loaded.title
    form.slug = loaded.slug
    form.excerpt = loaded.excerpt
    form.contentMd = loaded.contentMd
    form.categoryId = loaded.categoryId
    form.tags = loaded.tags
    form.featured = loaded.featured
    savedSnapshot.value = snapshot()
    dirty.value = false
  },
  { immediate: true },
)

// 表单任一字段变化时标记为有未保存修改
watch(
  () => [form.title, form.slug, form.excerpt, form.contentMd, form.categoryId, form.tags, form.featured],
  () => {
    if (draft.data.value) {
      dirty.value = snapshot() !== savedSnapshot.value
    }
  },
)

function snapshot(): string {
  return JSON.stringify([form.title, form.slug, form.excerpt, form.contentMd, form.categoryId, form.tags, form.featured])
}

function buildRequest() {
  return {
    title: form.title,
    slug: form.slug,
    excerpt: form.excerpt,
    contentMd: form.contentMd,
    categoryId: form.categoryId,
    tags: form.tags,
    featured: form.featured,
  }
}

async function save() {
  if (saving.value) return
  saving.value = true
  try {
    await saveDraft(postId, buildRequest())
    savedSnapshot.value = snapshot()
    dirty.value = false
    showToast('已保存草稿')
  } catch (e) {
    showToast(e instanceof Error ? e.message : '保存失败')
  } finally {
    saving.value = false
  }
}

async function publish() {
  if (saving.value) return
  saving.value = true
  try {
    await saveDraft(postId, buildRequest())
    await publishPost(postId)
    savedSnapshot.value = snapshot()
    dirty.value = false
    showToast('已发布')
    await router.push({ name: 'admin-posts' })
  } catch (e) {
    showToast(e instanceof Error ? e.message : '发布失败')
  } finally {
    saving.value = false
  }
}

// 离开时若有未保存修改，浏览器弹出确认
function onBeforeUnload(event: BeforeUnloadEvent) {
  if (dirty.value) {
    event.preventDefault()
  }
}

onMounted(() => {
  window.addEventListener('beforeunload', onBeforeUnload)
})

onBeforeUnmount(() => {
  window.removeEventListener('beforeunload', onBeforeUnload)
})
</script>
