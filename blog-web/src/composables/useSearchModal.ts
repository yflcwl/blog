import { ref } from 'vue'

const isOpen = ref(false)

/** 搜索弹窗的开关状态。导航栏按钮和快捷键都能打开它。 */
export function useSearchModal() {
  return {
    isOpen,
    open() {
      isOpen.value = true
    },
    close() {
      isOpen.value = false
    },
  }
}
