import { createPinia } from 'pinia'
import { createApp } from 'vue'
import {
  ElAlert,
  ElAvatar,
  ElBacktop,
  ElButton,
  ElDialog,
  ElEmpty,
  ElForm,
  ElFormItem,
  ElIcon,
  ElInput,
  ElInputNumber,
  ElOption,
  ElPagination,
  ElRadioButton,
  ElRadioGroup,
  ElResult,
  ElSelect,
  ElSkeleton,
  ElSwitch,
  ElTabPane,
  ElTabs,
  ElTag,
} from 'element-plus'
import 'element-plus/dist/index.css'
import 'element-plus/theme-chalk/dark/css-vars.css'
import App from './App.vue'
import { router } from './router'
import 'virtual:uno.css'
import './styles/main.css'
import './styles/element.css'
import './styles/dark.css'
import { useSiteStore } from './stores/site'
import { useThemeStore } from './stores/theme'

const app = createApp(App)
app.use(createPinia())
app.use(router)
for (const component of [
  ElAlert,
  ElAvatar,
  ElBacktop,
  ElButton,
  ElDialog,
  ElEmpty,
  ElForm,
  ElFormItem,
  ElIcon,
  ElInput,
  ElInputNumber,
  ElOption,
  ElPagination,
  ElRadioButton,
  ElRadioGroup,
  ElResult,
  ElSelect,
  ElSkeleton,
  ElSwitch,
  ElTabPane,
  ElTabs,
  ElTag,
]) {
  app.use(component)
}

useThemeStore().init()
// 站名、作者名等由后端配置提供，在首屏显示之前取回
useSiteStore().load()
app.mount('#app')

function showRipple(event: MouseEvent) {
  if (event.button !== 0 || (event.type === 'click' && event.detail !== 0)) return
  if (!(event.target instanceof Element)) return
  const button = event.target.closest<HTMLElement>('.action, .el-button')
  if (!button || button.dataset.ripple === 'none' ||
      button.matches(':disabled, .is-disabled, .is-loading') ||
      matchMedia('(prefers-reduced-motion: reduce)').matches) return

  const rect = button.getBoundingClientRect()
  const ripple = document.createElement('span')
  ripple.className = 'button-ripple'
  const keyboard = event.type === 'click'
  const x = keyboard ? rect.width / 2 : event.clientX - rect.left
  const y = keyboard ? rect.height / 2 : event.clientY - rect.top
  const radius = Math.hypot(Math.max(x, rect.width - x), Math.max(y, rect.height - y))
  ripple.style.left = x + 'px'
  ripple.style.top = y + 'px'
  ripple.style.width = radius * 2.3 + 'px'
  button.append(ripple)
  ripple.animate([
    { transform: 'translate(-50%, -50%) scale(.06)', opacity: .65 },
    { transform: 'translate(-50%, -50%) scale(.62)', opacity: .46, offset: .52 },
    { transform: 'translate(-50%, -50%) scale(1)', opacity: 0 },
  ], { duration: 720, easing: 'ease-out' }).onfinish = () => ripple.remove()
}

document.addEventListener('pointerdown', showRipple, true)
document.addEventListener('click', showRipple, true)
