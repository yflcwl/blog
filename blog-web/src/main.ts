import { createPinia } from 'pinia'
import { createApp } from 'vue'
import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css'
import App from './App.vue'
import { router } from './router'
import 'virtual:uno.css'
import './styles/main.css'
import './styles/element.css'
import { useSiteStore } from './stores/site'

const app = createApp(App)
app.use(createPinia())
app.use(router)
app.use(ElementPlus)

// 站名、作者名等由后端配置提供，在首屏显示之前取回
useSiteStore().load()
app.mount('#app')
