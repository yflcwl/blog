import { ref } from 'vue'
import type { NavName } from '../router/navState'

/** 读者最近访问过的列表页。文章页用它决定“返回列表”去哪里，导航栏用它决定高亮哪一项。 */
export const lastListRoute = ref<NavName>('home')
