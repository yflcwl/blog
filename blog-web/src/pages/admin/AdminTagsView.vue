<template>
  <div class="view-enter">
    <div class="flex items-center justify-between mb-6">
      <h1 class="text-2xl sm:text-3xl font-bold text-inkHeading tracking-tight">标签</h1>
      <el-button type="primary" data-tag-create @click="openCreate">
        <el-icon class="mr-1"><Plus /></el-icon>新建标签
      </el-button>
    </div>

    <LoadState v-if="!tags.data.value && tags.error.value" state="failed" @retry="tags.reload()" />
    <LoadState
      v-else-if="tags.data.value && tags.data.value.length === 0"
      state="empty"
      empty-text="还没有标签"
    />
    <div v-else-if="tags.data.value" data-tag-list class="flex flex-wrap gap-2.5">
      <div
        v-for="tag in tags.data.value"
        :key="tag.id"
        data-tag-item
        class="glass-panel inline-flex items-center gap-1 rounded-xl pl-3 pr-1 py-1 text-sm text-inkHeading"
      >
        <span class="font-medium truncate"># {{ tag.name }}</span>
        <span
          data-tag-count
          class="font-mono text-[11px] px-1.5 py-0.5 rounded-full bg-glacierPrimary/8 text-glacierPrimary"
          :title="`${tag.count} 篇文章`"
        >
          {{ tag.count }}
        </span>
        <span class="w-px h-3 bg-slate-200/90" aria-hidden="true"></span>
        <button
          type="button"
          data-tag-edit
          class="action action-sm action-quiet"
          @click="openEdit(tag)"
        >
          改名
        </button>
        <button
          type="button"
          data-tag-delete
          class="action action-sm action-quiet action-danger"
          @click="confirmDelete(tag)"
        >
          删除
        </button>
      </div>
    </div>
  </div>

  <el-dialog
    v-model="dialogOpen"
    :title="dialogTitle"
    width="min(420px, 94vw)"
    :append-to-body="false"
    :close-on-click-modal="!submitting"
    :close-on-press-escape="!submitting"
    :show-close="!submitting"
  >
    <div class="space-y-3">
      <el-input
        v-model="nameInput"
        data-tag-name-input
        placeholder="请输入标签名称"
        :disabled="submitting"
        @keyup.enter="submit"
      />
      <p v-if="formError" class="text-sm text-red-500" data-tag-error>{{ formError }}</p>
    </div>
    <template #footer>
      <div class="flex justify-end gap-2">
        <el-button :disabled="submitting" @click="dialogOpen = false">取消</el-button>
        <el-button
          type="primary"
          data-tag-submit
          :loading="submitting"
          :disabled="submitting"
          @click="submit"
        >
          确定
        </el-button>
      </div>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'
import { createTag, deleteTag, listAdminTags, renameTag, type AdminTagItem } from '../../api/adminTags'
import LoadState from '../../components/LoadState.vue'
import { useFetch } from '../../composables/useFetch'

const tags = useFetch(() => 0, listAdminTags)

const dialogOpen = ref(false)
const editingId = ref<string | null>(null)
const nameInput = ref('')
const formError = ref('')
const submitting = ref(false)

const dialogTitle = computed(() => (editingId.value ? '改名' : '新建标签'))

function openCreate() {
  editingId.value = null
  nameInput.value = ''
  formError.value = ''
  dialogOpen.value = true
}

function openEdit(tag: AdminTagItem) {
  editingId.value = tag.id
  nameInput.value = tag.name
  formError.value = ''
  dialogOpen.value = true
}

async function submit() {
  if (submitting.value) return
  const name = nameInput.value.trim()
  if (!name) {
    formError.value = '请输入标签名称'
    return
  }
  submitting.value = true
  formError.value = ''
  try {
    if (editingId.value) {
      await renameTag(editingId.value, name)
      ElMessage.success('已改名')
    } else {
      await createTag(name)
      ElMessage.success('已创建')
    }
    dialogOpen.value = false
    await tags.reload()
  } catch (error) {
    formError.value = error instanceof Error && error.message ? error.message : '操作失败'
  } finally {
    submitting.value = false
  }
}

async function confirmDelete(tag: AdminTagItem) {
  try {
    await ElMessageBox.confirm(
      `删除后相关文章会移除该标签，文章本身保留。确定删除标签「${tag.name}」吗？`,
      '删除确认',
      { type: 'warning', confirmButtonText: '删除', confirmButtonType: 'danger', cancelButtonText: '取消' },
    )
  } catch {
    return
  }
  try {
    await deleteTag(tag.id)
    ElMessage.success('已删除')
    await tags.reload()
  } catch (error) {
    ElMessage.error(error instanceof Error && error.message ? error.message : '删除失败')
  }
}
</script>
