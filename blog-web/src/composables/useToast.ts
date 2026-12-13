import { ref } from 'vue'

const message = ref('')
const visible = ref(false)
let hideTimer: number | undefined

const HIDE_DELAY_MS = 2200

/** 显示一条轻提示，2.2 秒后自动消失。新的提示会替换正在显示的提示。 */
export function showToast(text: string) {
  message.value = text
  visible.value = true
  window.clearTimeout(hideTimer)
  hideTimer = window.setTimeout(() => {
    visible.value = false
  }, HIDE_DELAY_MS)
}

export function useToast() {
  return { message, visible }
}
