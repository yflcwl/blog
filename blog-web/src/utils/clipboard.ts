/** 把文字放进剪贴板。返回是否成功，调用方据此决定显示什么提示。 */

/** 备用方式：选中的一个不可见的文本框，供不支持剪贴板接口的浏览器使用。 */
function copyWithSelection(text: string): boolean {
  const field = document.createElement('textarea')
  field.value = text
  field.style.position = 'fixed'
  field.style.opacity = '0'
  document.body.appendChild(field)
  field.select()
  const copied = document.execCommand('copy')
  field.remove()
  return copied
}

export async function copyText(text: string): Promise<boolean> {
  if (navigator.clipboard) {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch {
      // 浏览器拒绝写入时继续尝试备用方式
    }
  }
  return copyWithSelection(text)
}
