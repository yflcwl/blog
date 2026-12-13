import { createPinia } from 'pinia'
import { createApp } from 'vue'
import App from './App.vue'
import { router } from './router'
import '@unocss/reset/tailwind.css'
import 'virtual:uno.css'
import './styles/main.css'
import { useSiteStore } from './stores/site'

const app = createApp(App)
app.use(createPinia())
app.use(router)

// 站名、作者名等由后端配置提供，在首屏显示之前取回
useSiteStore().load()
app.mount('#app')
