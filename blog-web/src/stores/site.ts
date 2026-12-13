import { defineStore } from 'pinia'
import { ref } from 'vue'
import { getSite, type SiteInfo } from '../api/site'

const EMPTY: SiteInfo = { name: '', author: '', about: '', tagline: '', intro: '' }

/** 站点信息。整个应用只向后端请求一次。 */
export const useSiteStore = defineStore('site', () => {
  const site = ref<SiteInfo>(EMPTY)
  const loaded = ref(false)

  async function load() {
    if (loaded.value) return
    try {
      site.value = await getSite()
    } catch {
      // 后端暂时不可用时保持空值，页面上不显示站点信息
    }
    loaded.value = true
  }

  return { site, loaded, load }
})
