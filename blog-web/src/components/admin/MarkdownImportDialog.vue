<template>
  <div data-import-dialog-root @dragover.prevent @drop.prevent="onDialogDrop">
    <el-dialog
      v-model="isOpen"
      title="导入 Markdown"
      width="min(640px, 94vw)"
      modal-class="markdown-import-overlay"
      :append-to-body="false"
      :close-on-click-modal="false"
      :close-on-press-escape="!uploading"
      :show-close="!uploading"
    >
      <div class="space-y-4" data-import-dialog-content>
        <div
          data-import-md-drop
          class="import-drop"
          :data-active="dragTarget === 'md'"
          @dragover="dragTarget = 'md'"
          @dragleave.self="dragTarget = ''"
          :class="uploading ? 'opacity-60 pointer-events-none' : ''"
        >
          <input
            ref="mdInput"
            type="file"
            accept=".md,.markdown,text/markdown"
            class="hidden"
            data-import-md-input
            :disabled="uploading"
            @change="onMdChange"
          />
          <template v-if="!parsed && !mdFileName">
            <el-icon class="import-icon"><UploadFilled /></el-icon>
            <div class="font-medium text-inkHeading">拖入 Markdown 文件</div>
            <div class="mt-1 text-xs">支持 .md 和 .markdown，可同时拖入配图</div>
            <el-button type="primary" class="mt-3" :disabled="uploading" @click.stop.prevent="openMdPicker">
              选择 Markdown 文件
            </el-button>
          </template>
          <div v-else class="flex items-center justify-center gap-3">
            <el-icon class="text-glacierPrimary"><Document /></el-icon>
            <span class="min-w-0 truncate text-inkHeading">{{ mdFileName }}</span>
            <el-button
              size="small"
              type="danger"
              text
              data-import-md-clear
              :disabled="uploading"
              @click.stop.prevent="clearMarkdown"
            >
              删除
            </el-button>
          </div>
        </div>

        <template v-if="parsed">
          <div class="text-sm text-inkMuted">
            标题：<span class="font-medium text-inkHeading">{{ parsed.title }}</span>
          </div>

          <label
            data-import-image-drop
            class="import-drop cursor-pointer"
            :data-active="dragTarget === 'image'"
            @dragover="dragTarget = 'image'"
            @dragleave.self="dragTarget = ''"
            :class="uploading ? 'opacity-60 pointer-events-none' : ''"
          >
            <input
              type="file"
              accept="image/*"
              multiple
              class="sr-only"
              data-import-image-input
              :disabled="uploading"
              @change="onImageChange"
            />
            <el-icon class="import-icon"><Picture /></el-icon>
            点击选择或拖入本地图片（可多选）
          </label>

          <div v-if="parsed.localImages.length > 0" class="space-y-2">
            <div
              v-for="(item, index) in parsed.localImages"
              :key="item.target"
              class="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 px-3 py-2"
            >
              <div class="min-w-0 flex-1">
                <div class="font-mono text-xs text-inkMuted truncate" :title="item.target">
                  {{ item.target }}
                </div>
                <div class="mt-0.5 flex items-center gap-2 text-sm">
                  <span class="truncate">{{ item.fileName }}</span>
                  <span v-if="matches[item.target]" class="text-xs text-emerald-600 shrink-0">
                    已匹配 {{ matchedName(item.target) }}
                  </span>
                  <span v-else class="text-xs text-red-500 shrink-0">未匹配</span>
                </div>
              </div>
              <label
                class="action action-sm shrink-0"
                :class="uploading ? 'opacity-60 pointer-events-none' : ''"
              >
                <input
                  type="file"
                  accept="image/*"
                  class="hidden"
                  :data-image-row-input="index"
                  :disabled="uploading"
                  @change="onRowImageChange(index, $event)"
                />
                选择图片
              </label>
            </div>
          </div>
          <p v-else class="text-sm text-inkMuted">没有需要上传的本地图片</p>
        </template>

        <el-alert v-if="error" :title="error" type="error" :closable="false" />

        <div class="flex justify-end gap-2">
          <el-button :disabled="uploading" @click="isOpen = false">取消</el-button>
          <el-button
            type="primary"
            data-import-confirm
            :loading="uploading"
            :disabled="!canConfirm"
            @click="confirmImport"
          >
            导入
          </el-button>
        </div>
      </div>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { Document, Picture, UploadFilled } from '@element-plus/icons-vue'
import { computed, ref, watch } from 'vue'
import { createPost, deletePost, saveDraft } from '../../api/admin'
import { uploadImage } from '../../api/upload'
import {
  matchImageFiles,
  parseMarkdown,
  replaceLocalImages,
  type ParsedMarkdown,
} from '../../utils/markdownImport'

const props = defineProps<{ modelValue: boolean }>()
const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  imported: [postId: string]
}>()

const isOpen = computed({
  get: () => props.modelValue,
  set: (value: boolean) => emit('update:modelValue', value),
})

const mdInput = ref<HTMLInputElement | null>(null)
const mdFileName = ref('')
const parsed = ref<ParsedMarkdown | null>(null)
const matches = ref<Record<string, File>>({})
const uploading = ref(false)
const error = ref('')

// 已成功上传的文件地址缓存；失败的不缓存，重试时会重新上传
const uploadCache = new Map<File, string>()

// 每次选择 Markdown 或关闭重置都会递增，用于丢弃过期的 file.text() 读取结果
let mdReadGeneration = 0

const canConfirm = computed(() => {
  if (!parsed.value || uploading.value) return false
  return parsed.value.localImages.every((item) => matches.value[item.target] !== undefined)
})

function errorMessage(err: unknown, fallback: string) {
  if (err instanceof Error && err.message) return err.message
  return fallback
}

const dragTarget = ref('')

function reset() {
  dragTarget.value = ''
  mdReadGeneration++
  mdFileName.value = ''
  parsed.value = null
  matches.value = {}
  uploadCache.clear()
  error.value = ''
  if (mdInput.value) mdInput.value.value = ''
}

function openMdPicker() {
  mdInput.value?.click()
}

function clearMarkdown() {
  if (uploading.value) return
  reset()
}

function isMarkdownFile(file: File) {
  const name = file.name.toLowerCase()
  return name.endsWith('.md') || name.endsWith('.markdown') || file.type === 'text/markdown'
}

async function loadMarkdownFile(file: File) {
  const generation = ++mdReadGeneration
  error.value = ''
  try {
    const text = await file.text()
    if (generation !== mdReadGeneration || uploading.value) return false
    parsed.value = parseMarkdown(file.name, text)
    mdFileName.value = file.name
    matches.value = {}
    uploadCache.clear()
    return true
  } catch (err) {
    if (generation !== mdReadGeneration || uploading.value) return false
    reset()
    error.value = errorMessage(err, '读取 Markdown 失败')
    return false
  }
}

async function onMdChange(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  try {
    await loadMarkdownFile(file)
  } finally {
    input.value = ''
  }
}

function pickImageFiles(files: FileList | File[] | null | undefined): File[] {
  if (!files) return []
  return Array.from(files).filter((file) => file.type.startsWith('image/'))
}

function applyImageFiles(files: FileList | File[] | null | undefined) {
  if (uploading.value || !parsed.value) return
  const images = pickImageFiles(files)
  if (images.length === 0) return
  // 只自动补充尚未匹配的行，保留用户手动指定或之前匹配好的结果
  const unmatched = parsed.value.localImages.filter((item) => matches.value[item.target] === undefined)
  const matched = matchImageFiles(unmatched, images)
  if (matched.size === 0) return
  matches.value = { ...matches.value, ...Object.fromEntries(matched) }
}

function onImageChange(event: Event) {
  const input = event.target as HTMLInputElement
  applyImageFiles(input.files)
  input.value = ''
}

async function onDialogDrop(event: DragEvent) {
  dragTarget.value = ''
  if (uploading.value) return
  const files = Array.from(event.dataTransfer?.files ?? [])
  const mdFile = files.find(isMarkdownFile)
  if (!mdFile) {
    applyImageFiles(files)
    return
  }
  const images = pickImageFiles(files)
  if (await loadMarkdownFile(mdFile)) {
    if (uploading.value) return
    applyImageFiles(images)
  }
}

function onRowImageChange(index: number, event: Event) {
  const input = event.target as HTMLInputElement
  const item = parsed.value?.localImages[index]
  const image = pickImageFiles(input.files)[0]
  if (item && image && !uploading.value) {
    matches.value = { ...matches.value, [item.target]: image }
  }
  input.value = ''
}

function matchedName(target: string) {
  return matches.value[target]?.name ?? ''
}

async function confirmImport() {
  const current = parsed.value
  if (!current || !canConfirm.value) return
  error.value = ''
  uploading.value = true
  try {
    const urls = new Map<string, string>()
    for (const item of current.localImages) {
      const file = matches.value[item.target]
      if (!file) {
        error.value = `缺少图片：${item.fileName}`
        return
      }
      let url = uploadCache.get(file)
      if (url === undefined) {
        const uploaded = await uploadImage(file)
        url = uploaded.url
        uploadCache.set(file, url)
      }
      urls.set(item.target, url)
    }

    const contentMd = replaceLocalImages(current.contentMd, urls)

    let postId: string
    try {
      const created = await createPost('')
      postId = created.id
    } catch (err) {
      error.value = errorMessage(err, '创建文章失败')
      return
    }

    try {
      await saveDraft(postId, {
        title: current.title,
        slug: '',
        excerpt: '',
        contentMd,
        tags: '',
        featured: false,
      })
    } catch (err) {
      await deletePost(postId).catch(() => {})
      error.value = errorMessage(err, '保存草稿失败')
      return
    }

    emit('imported', postId)
    isOpen.value = false
  } catch (err) {
    error.value = errorMessage(err, '导入失败')
  } finally {
    uploading.value = false
  }
}

watch(
  () => props.modelValue,
  (open) => {
    if (!open) reset()
  },
)
</script>

<style>
.markdown-import-overlay.el-overlay {
  background-color: rgba(255, 255, 255, 0.35);
  backdrop-filter: blur(4px);
}
</style>

<style scoped>
.import-drop {
  display: block;
  padding: 22px 16px;
  border: 1px dashed #9dbdf3;
  border-radius: 16px;
  color: var(--text-muted);
  text-align: center;
  background: linear-gradient(120deg, #f8fbff, #ecf6ff);
  transition: border-color .2s, box-shadow .2s;
}
.import-drop:is(:hover, :focus-within, [data-active="true"]) {
  border-color: var(--color-primary);
  box-shadow: 0 0 0 4px #3982ff14;
}
.import-drop[data-active="true"] { background: #deeeff; }
.import-icon.el-icon {
  display: flex;
  margin: 0 auto 10px;
  width: 44px;
  height: 44px;
  border-radius: 14px;
  color: var(--color-primary);
  font-size: 25px;
  background: white;
  box-shadow: 0 4px 12px #255ebb1c;
}
</style>
