import { ElMessage } from 'element-plus'

export type ToastType = 'success' | 'warning' | 'error' | 'info'

/**
 * 显示一条轻提示。基于 Element Plus 的 ElMessage 实现，自动消失。
 * 新的提示会替换正在显示的提示。
 */
export function showToast(text: string, type: ToastType = 'success') {
  ElMessage({ message: text, type, grouping: true, duration: 2200 })
}
