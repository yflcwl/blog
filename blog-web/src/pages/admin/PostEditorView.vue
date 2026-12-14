<template>
  <div class="view-enter">
    <BackToTop />
    <div class="flex items-center justify-between mb-6 gap-3 flex-wrap">
      <div class="flex items-center gap-3">
        <button
          type="button"
          data-editor-back
          class="inline-flex items-center gap-2 px-4 py-2 rounded-full glass-panel hover:bg-white text-sm font-medium text-inkHeading hover:text-glacierPrimary transition cursor-pointer"
          @click="goBack"
        >
          <el-icon><ArrowLeft /></el-icon> 返回列表
        </button>
        <span v-if="currentId" class="font-mono text-xs text-inkMuted">#{{ currentId }}</span>
      </div>
      <div class="flex items-center gap-2">
        <span v-if="saving" class="text-xs text-inkMuted">保存中…</span>
        <el-button :disabled="saving || uploadingImages" @click="save">保存草稿</el-button>
        <el-button type="primary" :disabled="saving || uploadingImages || !draft.data.value" @click="publish">发布</el-button>
      </div>
    </div>

    <el-result
      v-if="!draft.data.value && draft.error.value"
      icon="error"
      title="内容加载失败"
      sub-title="请稍后重试"
    >
      <template #extra>
        <el-button type="primary" @click="draft.reload()">重试</el-button>
      </template>
    </el-result>

    <div v-else-if="draft.data.value" class="space-y-5">
      <!-- 正文：先写正文，占满整行 -->
      <div class="glass-panel rounded-2xl overflow-hidden flex flex-col">
        <div class="px-5 py-3 border-b border-slate-200/70 flex items-center justify-between gap-3">
          <el-radio-group v-model="preview">
            <el-radio-button :value="false">编辑</el-radio-button>
            <el-radio-button :value="true">预览</el-radio-button>
          </el-radio-group>
          <div class="flex items-center gap-3">
            <span v-if="uploadingImages" class="text-xs text-inkMuted">图片上传中…</span>
            <el-button
              size="small"
              data-upload-image-button
              :disabled="preview || uploadingImages"
              @mousedown.prevent
              @click="openImagePicker"
            >
              上传图片
            </el-button>
            <input
              ref="imageInput"
              type="file"
              accept="image/*"
              multiple
              class="hidden"
              data-upload-image-input
              :disabled="uploadingImages"
              @change="onImageInputChange"
            />
            <span v-if="!preview" class="font-mono text-xs text-inkMuted/70">{{ form.contentMd.length }} 字</span>
          </div>
        </div>
        <div @paste="onPaste" @dragover="onDragOver" @drop="onDrop">
          <el-input
            v-if="!preview"
            ref="contentInput"
            v-model="form.contentMd"
            type="textarea"
            :rows="16"
            resize="vertical"
            class="editor-textarea"
            placeholder="用 Markdown 写正文…"
          />
          <div v-else class="px-5 py-4 min-h-[28rem]">
            <MarkdownPreview :content-md="form.contentMd" />
          </div>
        </div>
      </div>

      <!-- 元信息：标题等放到正文下方 -->
      <div class="glass-panel rounded-2xl p-5 sm:p-6 space-y-5">
        <el-form label-position="top">
          <el-form-item label="标题">
            <el-input v-model="form.title" placeholder="文章标题" />
          </el-form-item>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <el-form-item label="地址名（可选）">
              <el-input v-model="form.slug" placeholder="留空则发布后使用文章编号" />
              <p class="mt-1 text-xs text-inkMuted">只能是小写字母、数字和连字符</p>
            </el-form-item>
            <el-form-item label="摘要（可选）">
              <el-input
                v-model="form.excerpt"
                type="textarea"
                :rows="2"
                resize="vertical"
                placeholder="显示在文章卡片上的简介"
              />
            </el-form-item>
          </div>

          <el-form-item label="标签（可选）">
            <el-select
              v-model="selectedTags"
              multiple
              filterable
              clearable
              placeholder="选择已有标签"
              class="w-full"
            >
              <el-option v-for="tag in tagOptions" :key="tag.id" :label="tag.name" :value="tag.name" />
            </el-select>
          </el-form-item>

          <el-form-item>
            <el-switch v-model="form.featured" active-text="发布后置顶显示" />
          </el-form-item>
        </el-form>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { ArrowLeft } from '@element-plus/icons-vue'
import {
  createPost,
  deletePost,
  getDraft,
  publishPost,
  saveDraft,
  type DraftResponse,
} from '../../api/admin'
import { listAdminTags } from '../../api/adminTags'
import { uploadImage } from '../../api/upload'
import BackToTop from '../../components/BackToTop.vue'
import MarkdownPreview from '../../components/MarkdownPreview.vue'
import { useFetch } from '../../composables/useFetch'
import { insertImageMarkdown } from '../../utils/markdownInsert'

const route = useRoute()
const router = useRouter()
const isNewRoute = route.name === 'admin-post-new'
const initialPostId = isNewRoute ? null : (route.params.id as string)
const currentId = ref<string | null>(initialPostId)

function blankDraft(): DraftResponse {
  return {
    postId: '',
    title: '',
    slug: '',
    excerpt: '',
    contentMd: '',
    tags: '',
    featured: false,
    updatedAt: null,
  }
}

const draft = useFetch(
  () => (isNewRoute ? 'new' : (initialPostId as string)),
  () => (isNewRoute || !initialPostId ? Promise.resolve(blankDraft()) : getDraft(initialPostId)),
)

// 已有标签，供发布时选择
const tags = useFetch(() => 0, listAdminTags)
const tagOptions = computed(() => tags.data.value ?? [])

// 当前选中的标签名数组（UI 多选用），提交时再拼回逗号分隔字符串
const selectedTags = ref<string[]>([])

const saving = ref(false)

// 正文区的编辑 / 预览视角切换
const preview = ref(false)

// 正文编辑区与图片上传控件
interface ContentInputRef {
  textarea?: HTMLTextAreaElement | { value?: HTMLTextAreaElement }
  $el?: Element
}
const contentInput = ref<ContentInputRef | null>(null)
const imageInput = ref<HTMLInputElement | null>(null)
const uploadingImages = ref(false)

interface TextSelection {
  start: number
  end: number
}
// 最近一次有效的 textarea 选区；点击工具栏按钮会抢走焦点，上传时用它定位光标
const lastSelection = ref<TextSelection | null>(null)
const SELECTION_EVENTS = ['select', 'keyup', 'mouseup', 'click', 'input', 'blur'] as const
let trackedTextarea: HTMLTextAreaElement | null = null

// 编辑中的表单内容，从工作副本加载（标签单独用 selectedTags 数组承载，便于多选）
const form = reactive({
  title: '',
  slug: '',
  excerpt: '',
  contentMd: '',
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
    selectedTags.value = splitTagNames(loaded.tags)
    form.featured = loaded.featured
    savedSnapshot.value = snapshot()
    dirty.value = false
  },
  { immediate: true },
)

// 表单任一字段变化时标记为有未保存修改
watch(
  () => [form.title, form.slug, form.excerpt, form.contentMd, selectedTags.value, form.featured],
  () => {
    if (draft.data.value) {
      dirty.value = snapshot() !== savedSnapshot.value
    }
  },
)

/** 把逗号分隔的标签字符串拆成去重后的名称数组（与后端 DraftRequest.splitTagNames 一致）。 */
function splitTagNames(raw: string): string[] {
  return raw
    .split(/[,，]/)
    .map((name) => name.trim())
    .filter((name) => name.length > 0)
}

function snapshot(): string {
  return JSON.stringify([form.title, form.slug, form.excerpt, form.contentMd, selectedTags.value, form.featured])
}

function buildRequest() {
  return {
    title: form.title,
    slug: form.slug,
    excerpt: form.excerpt,
    contentMd: form.contentMd,
    tags: selectedTags.value.join(','),
    featured: form.featured,
  }
}

async function saveDraftInternal(syncRoute = true): Promise<string> {
  let id = currentId.value
  let created = false
  if (!id) {
    const createdPost = await createPost('')
    id = createdPost.id
    currentId.value = id
    created = true
  }
  try {
    await saveDraft(id, buildRequest())
  } catch (e) {
    if (created) {
      await deletePost(id).catch(() => {})
      currentId.value = null
    }
    throw e
  }
  if (syncRoute && route.name === 'admin-post-new') {
    await router.replace({ name: 'admin-post-edit', params: { id } })
  }
  return id
}

async function save() {
  if (saving.value || uploadingImages.value) return
  saving.value = true
  try {
    await saveDraftInternal()
    savedSnapshot.value = snapshot()
    dirty.value = false
    ElMessage.success('已保存草稿')
  } catch (e) {
    ElMessage.error(e instanceof Error ? e.message : '保存失败')
  } finally {
    saving.value = false
  }
}

async function goBack() {
  if (saving.value || uploadingImages.value) return
  if (!dirty.value) {
    await router.push({ name: 'admin-posts' })
    return
  }
  try {
    await ElMessageBox.confirm('是否存草稿', '提示', {
      confirmButtonText: '存草稿',
      cancelButtonText: '不保存',
      distinguishCancelAndClose: true,
      type: 'warning',
    })
  } catch (e) {
    if (e === 'cancel') {
      await router.push({ name: 'admin-posts' })
    }
    return
  }
  if (saving.value || uploadingImages.value) return
  saving.value = true
  try {
    await saveDraftInternal(false)
    savedSnapshot.value = snapshot()
    dirty.value = false
    await router.push({ name: 'admin-posts' })
  } catch (e) {
    ElMessage.error(e instanceof Error ? e.message : '保存失败')
  } finally {
    saving.value = false
  }
}

async function publish() {
  if (saving.value || uploadingImages.value) return
  try {
    await ElMessageBox.confirm('确定发布这篇文章吗？', '发布确认', {
      confirmButtonText: '发布',
      cancelButtonText: '取消',
      type: 'warning',
    })
  } catch {
    return
  }
  if (saving.value || uploadingImages.value) return
  saving.value = true
  let savedId: string | null = null
  try {
    const id = await saveDraftInternal(false)
    savedId = id
    savedSnapshot.value = snapshot()
    dirty.value = false
    await publishPost(id)
    ElMessage.success('已发布')
    await router.push({ name: 'admin-posts' })
  } catch (e) {
    if (savedId && route.name === 'admin-post-new') {
      await router.replace({ name: 'admin-post-edit', params: { id: savedId } }).catch(() => {})
    }
    ElMessage.error(e instanceof Error ? e.message : '发布失败')
  } finally {
    saving.value = false
  }
}

function getTextarea(): HTMLTextAreaElement | null {
  const instance = contentInput.value
  if (!instance) return null
  const root = instance.$el
  if (root instanceof Element) {
    const textarea = root.querySelector('textarea')
    if (textarea) return textarea
  }
  const exposed = instance.textarea
  if (exposed instanceof HTMLTextAreaElement) return exposed
  if (exposed && typeof exposed === 'object' && 'value' in exposed) {
    const value = (exposed as { value?: unknown }).value
    if (value instanceof HTMLTextAreaElement) return value
  }
  return null
}

function validSelection(textarea: HTMLTextAreaElement): TextSelection | null {
  const length = form.contentMd.length
  const { selectionStart: start, selectionEnd: end } = textarea
  if (
    typeof start !== 'number' ||
    typeof end !== 'number' ||
    Number.isNaN(start) ||
    Number.isNaN(end) ||
    start < 0 ||
    end < 0 ||
    start > end ||
    start > length ||
    end > length
  ) {
    return null
  }
  return { start, end }
}

function captureSelection() {
  const textarea = getTextarea()
  if (!textarea) return
  const valid = validSelection(textarea)
  if (valid) lastSelection.value = valid
}

function unbindTextareaSelectionTracking() {
  if (!trackedTextarea) return
  for (const type of SELECTION_EVENTS) {
    trackedTextarea.removeEventListener(type, captureSelection)
  }
  trackedTextarea = null
}

function bindTextareaSelectionTracking() {
  const textarea = getTextarea()
  if (textarea === trackedTextarea) return
  unbindTextareaSelectionTracking()
  if (!textarea) return
  trackedTextarea = textarea
  for (const type of SELECTION_EVENTS) {
    textarea.addEventListener(type, captureSelection)
  }
}

/** 读取当前光标/选区；未聚焦时用最近一次有效选区，都没有或越界则退回正文末尾。 */
function currentSelection(): TextSelection {
  const length = form.contentMd.length
  const fallback = { start: length, end: length }
  const textarea = getTextarea()
  if (textarea && document.activeElement === textarea) {
    const current = validSelection(textarea)
    if (current) {
      lastSelection.value = current
      return current
    }
    return fallback
  }
  const last = lastSelection.value
  if (last && last.start >= 0 && last.end >= last.start && last.end <= length) {
    return { ...last }
  }
  return fallback
}

/** 聚焦时记录当前选区；失焦后 lastSelection 仍保留最近一次有效位置。 */
function rememberSelectionIfFocused() {
  const textarea = getTextarea()
  if (!textarea || document.activeElement !== textarea) return
  captureSelection()
}

function imageFilesFrom(files: FileList | File[] | null | undefined): File[] {
  if (!files) return []
  return Array.from(files).filter((file) => file.type.startsWith('image/'))
}

function imageAlt(file: File): string {
  return file.name.replace(/[\[\]]/g, '')
}

async function uploadAndInsertImages(images: File[]) {
  if (uploadingImages.value) return
  uploadingImages.value = true
  try {
    let { start, end } = currentSelection()
    for (const file of images) {
      let url: string
      try {
        const uploaded = await uploadImage(file)
        url = uploaded.url
      } catch (e) {
        ElMessage.error(e instanceof Error && e.message ? e.message : '图片上传失败')
        continue
      }
      const inserted = insertImageMarkdown(form.contentMd, start, end, url, imageAlt(file))
      form.contentMd = inserted.content
      start = inserted.cursor
      end = inserted.cursor
      lastSelection.value = { start: inserted.cursor, end: inserted.cursor }
      await nextTick()
      const textarea = getTextarea()
      if (textarea) {
        textarea.focus()
        textarea.setSelectionRange(inserted.cursor, inserted.cursor)
      }
    }
  } finally {
    uploadingImages.value = false
  }
}

function openImagePicker() {
  if (preview.value || uploadingImages.value) return
  rememberSelectionIfFocused()
  imageInput.value?.click()
}

async function onImageInputChange(event: Event) {
  const input = event.target as HTMLInputElement
  const images = imageFilesFrom(input.files)
  input.value = ''
  if (images.length === 0) return
  await uploadAndInsertImages(images)
}

async function onPaste(event: ClipboardEvent) {
  if (preview.value) return
  const images = imageFilesFrom(event.clipboardData?.files)
  if (images.length === 0) return
  event.preventDefault()
  if (uploadingImages.value) {
    ElMessage.warning('图片正在上传，请稍候')
    return
  }
  await uploadAndInsertImages(images)
}

function isFileDrag(event: DragEvent): boolean {
  const types = event.dataTransfer?.types
  return types ? Array.from(types).includes('Files') : false
}

function onDragOver(event: DragEvent) {
  if (!isFileDrag(event)) return
  event.preventDefault()
}

async function onDrop(event: DragEvent) {
  if (!isFileDrag(event)) return
  event.preventDefault()
  if (preview.value) return
  if (uploadingImages.value) {
    ElMessage.warning('图片正在上传，请稍候')
    return
  }
  const images = imageFilesFrom(event.dataTransfer?.files)
  if (images.length === 0) return
  await uploadAndInsertImages(images)
}

watch(
  [() => draft.data.value, preview],
  async () => {
    lastSelection.value = null
    await nextTick()
    bindTextareaSelectionTracking()
  },
  { immediate: true },
)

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
  unbindTextareaSelectionTracking()
})
</script>

<style scoped>
.editor-textarea :deep(.el-textarea__inner) {
  background: transparent;
  box-shadow: none;
  font-family: "JetBrains Mono", monospace;
  font-size: 0.875rem;
  line-height: 1.7;
  padding: 1rem 1.25rem;
  min-height: 28rem;
}
</style>
