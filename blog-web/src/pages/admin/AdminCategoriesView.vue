<template>
  <div class="view-enter">
    <div class="flex items-center justify-between mb-6">
      <h1 class="font-serif text-2xl font-semibold text-inkHeading">分类</h1>
      <button
        type="button"
        class="rounded-xl brand-gradient text-white text-sm font-medium px-5 py-2 shadow-sm transition hover:opacity-95 cursor-pointer"
        @click="startCreate"
      >
        新建分类
      </button>
    </div>

    <LoadState v-if="!categories.data.value && categories.error.value" state="failed" @retry="categories.reload()" />
    <LoadState v-else-if="categories.data.value && categories.data.value.length === 0" state="empty" empty-text="还没有分类" />

    <ul v-else-if="categories.data.value" class="space-y-3">
      <li
        v-for="category in categories.data.value"
        :key="category.id"
        class="glass-card rounded-2xl px-5 py-4 flex items-center justify-between gap-4"
      >
        <div class="min-w-0">
          <div class="font-serif text-base font-medium text-inkHeading">{{ category.name }}</div>
          <div class="font-mono text-xs text-inkMuted mt-0.5">{{ category.slug }}</div>
        </div>
        <div class="flex items-center gap-2 shrink-0">
          <button
            type="button"
            class="text-sm text-inkMuted hover:text-glacierPrimary transition cursor-pointer"
            @click="startEdit(category)"
          >
            改名
          </button>
          <button
            type="button"
            class="text-sm text-inkMuted hover:text-red-500 transition cursor-pointer"
            @click="confirmDelete(category)"
          >
            删除
          </button>
        </div>
      </li>
    </ul>

    <!-- 新建或改名共用一个表单弹层 -->
    <div
      v-if="editing"
      class="fixed inset-0 z-40 flex items-center justify-center px-4 bg-slate-900/20 backdrop-blur-sm"
      @click.self="editing = null"
    >
      <div class="glass-panel rounded-3xl w-full max-w-sm p-6 sm:p-8">
        <h2 class="font-serif text-xl font-semibold text-inkHeading mb-5">
          {{ editing.id ? '改名' : '新建分类' }}
        </h2>
        <form class="space-y-4" @submit.prevent="submit">
          <div>
            <label for="cat-name" class="block text-sm font-medium text-inkHeading mb-1.5">名称</label>
            <input
              id="cat-name"
              v-model="form.name"
              type="text"
              class="w-full rounded-xl bg-white/80 border border-white/90 px-4 py-2.5 text-sm text-inkHeading focus:outline-none focus:border-glacierPrimary focus:ring-2 focus:ring-glacierPrimary/20 transition"
              placeholder="分类名称"
            />
          </div>
          <div>
            <label for="cat-slug" class="block text-sm font-medium text-inkHeading mb-1.5">地址名</label>
            <input
              id="cat-slug"
              v-model="form.slug"
              type="text"
              class="w-full rounded-xl bg-white/80 border border-white/90 px-4 py-2.5 text-sm text-inkHeading focus:outline-none focus:border-glacierPrimary focus:ring-2 focus:ring-glacierPrimary/20 transition"
              placeholder="小写字母、数字和连字符"
            />
          </div>
          <p v-if="formError" class="text-sm text-red-500" role="alert">{{ formError }}</p>
          <div class="flex items-center gap-2 justify-end pt-1">
            <button
              type="button"
              class="rounded-xl bg-white/80 hover:bg-white border border-white/90 text-inkHeading text-sm font-medium px-4 py-2 transition cursor-pointer"
              @click="editing = null"
            >
              取消
            </button>
            <button
              type="submit"
              :disabled="submitting"
              class="rounded-xl brand-gradient text-white text-sm font-medium px-5 py-2 shadow-sm transition hover:opacity-95 cursor-pointer disabled:opacity-60"
            >
              {{ submitting ? '保存中…' : '保存' }}
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue'
import {
  createCategory,
  deleteCategory,
  listCategories,
  updateCategory,
  type AdminCategoryItem,
} from '../../api/admin'
import LoadState from '../../components/LoadState.vue'
import { useFetch } from '../../composables/useFetch'
import { showToast } from '../../composables/useToast'

const categories = useFetch(() => true, () => listCategories())

const editing = ref<{ id?: string } | null>(null)
const form = reactive({ name: '', slug: '' })
const formError = ref('')
const submitting = ref(false)

function startCreate() {
  form.name = ''
  form.slug = ''
  formError.value = ''
  editing.value = {}
}

function startEdit(category: AdminCategoryItem) {
  form.name = category.name
  form.slug = category.slug
  formError.value = ''
  editing.value = { id: category.id }
}

async function submit() {
  if (submitting.value) return
  formError.value = ''
  submitting.value = true
  try {
    if (editing.value?.id) {
      await updateCategory(editing.value.id, { name: form.name, slug: form.slug, sort: 0 })
      showToast('已保存')
    } else {
      await createCategory({ name: form.name, slug: form.slug, sort: 0 })
      showToast('已新建分类')
    }
    editing.value = null
    await categories.reload()
  } catch (e) {
    formError.value = e instanceof Error ? e.message : '保存失败'
  } finally {
    submitting.value = false
  }
}

async function confirmDelete(category: AdminCategoryItem) {
  if (!window.confirm(`确定删除分类「${category.name}」吗？分类下的文章会变成未分类。`)) return
  try {
    await deleteCategory(category.id)
    showToast('已删除')
    await categories.reload()
  } catch (e) {
    showToast(e instanceof Error ? e.message : '删除失败')
  }
}
</script>
